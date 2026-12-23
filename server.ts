import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import {
  type AuthenticatedRequest,
  createSessionToken,
  csvEscape,
  hashPassword,
  isValidEmail,
  isValidImageUrl,
  requireAuth,
  requireRole,
  sanitizeString,
  verifyConstantTime,
  verifyPassword,
} from './server/auth.ts';
import {
  addActivity,
  computeDaysOverdue,
  FINE_PER_DAY,
  getDb,
  nextId,
  saveDb,
  toPublicUser,
} from './server/db.ts';
import type { BookCoverTheme, BorrowingRecord, DashboardSummary, UserRole } from './src/types.ts';

const PORT = Number(process.env.PORT) || 3000;
const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
const DIST_DIR = path.resolve(process.cwd(), 'dist');

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const COVER_THEMES: BookCoverTheme[] = [
  'navy',
  'teal',
  'slate',
  'emerald',
  'burgundy',
  'amber',
  'indigo',
  'forest',
];

function getAdminPasscode(): string {
  return (process.env.ADMIN_PASSCODE || '').trim();
}

function enrichBorrowing(record: BorrowingRecord) {
  const db = getDb();
  const book = db.books.find((b) => b.id === record.bookId);
  const user = db.users.find((u) => u.id === record.userId);
  const daysOverdue =
    record.status === 'borrowed' || record.status === 'overdue'
      ? computeDaysOverdue(record.dueDate, null)
      : record.status === 'returned'
        ? computeDaysOverdue(record.dueDate, record.returnDate)
        : 0;
  const effectiveStatus =
    record.status === 'borrowed' && daysOverdue > 0 ? 'overdue' : record.status;

  return {
    ...record,
    status: effectiveStatus,
    bookTitle: book?.title || 'Unknown Book',
    bookAuthor: book?.author || 'Unknown Author',
    bookIsbn: book?.isbn || '',
    bookCategory: book?.categoryName || 'General',
    bookCoverImage: book?.coverImage || '',
    bookCoverTheme: book?.coverTheme || 'navy',
    borrowerName: user?.fullName || 'Unknown Member',
    borrowerEmail: user?.email || '',
    borrowerCode: user?.memberCode || '',
    daysOverdue,
    estimatedFine: Number((daysOverdue * FINE_PER_DAY).toFixed(2)),
  };
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 60);
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(express.json({ limit: '4mb' }));

  // Basic security headers safe for iframe preview
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Serve validated uploaded cover images safely
  app.use('/uploads', express.static(UPLOADS_DIR, { dotfiles: 'deny', index: false }));

  // --- Public Config ---
  app.get('/api/config', (_req: Request, res: Response) => {
    const db = getDb();
    const admin = db.users.find((u) => u.role === 'admin');
    res.json({
      adminClaimed: Boolean(db.meta.adminClaimed && admin?.passwordHash),
      adminPasscodeConfigured: getAdminPasscode().length > 0,
    });
  });

  // --- One-time First-Run Admin Claim ---
  app.post('/api/auth/claim-admin', (req: Request, res: Response) => {
    const db = getDb();
    const envPasscode = getAdminPasscode();
    if (envPasscode.length > 0) {
      res.status(403).json({ error: 'Administrator login is already protected by server passcode.' });
      return;
    }
    const existingAdmin = db.users.find((u) => u.role === 'admin');
    if (db.meta.adminClaimed && existingAdmin?.passwordHash) {
      res.status(409).json({ error: 'Administrator account has already been configured.' });
      return;
    }

    const fullName = sanitizeString(req.body?.fullName, 120) || 'Library Administrator';
    const email = sanitizeString(req.body?.email, 160).toLowerCase();
    const username = sanitizeString(req.body?.username, 60).toLowerCase() || 'admin';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid administrator email address.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Administrator password must be at least 8 characters long.' });
      return;
    }

    if (existingAdmin) {
      existingAdmin.fullName = fullName;
      existingAdmin.email = email;
      existingAdmin.username = username;
      existingAdmin.passwordHash = hashPassword(password);
      existingAdmin.status = 'active';
      db.meta.adminClaimed = true;
      addActivity(db, 'member', `Administrator account initialized for ${fullName}`, fullName);
      saveDb(db);

      const token = createSessionToken({
        userId: existingAdmin.id,
        role: existingAdmin.role,
        email: existingAdmin.email,
      });
      res.status(201).json({ token, user: toPublicUser(existingAdmin) });
      return;
    }

    res.status(500).json({ error: 'Unable to initialize administrator record.' });
  });

  // --- Student Registration ---
  app.post('/api/auth/register', (req: Request, res: Response) => {
    const db = getDb();
    const fullName = sanitizeString(req.body?.fullName, 120);
    const email = sanitizeString(req.body?.email, 160).toLowerCase();
    const rawUsername = sanitizeString(req.body?.username, 60).toLowerCase();
    const username = rawUsername || email.split('@')[0].replace(/[^a-z0-9._-]/g, '');
    const department = sanitizeString(req.body?.department, 120) || 'General Studies';
    const phone = sanitizeString(req.body?.phone, 40);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (fullName.length < 2) {
      res.status(400).json({ error: 'Please enter your full name.' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (username.length < 3) {
      res.status(400).json({ error: 'Username must be at least 3 characters.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      return;
    }
    if (db.users.some((u) => u.email.toLowerCase() === email)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }
    if (db.users.some((u) => u.username.toLowerCase() === username)) {
      res.status(409).json({ error: 'This username is already taken.' });
      return;
    }

    const id = nextId(db.users);
    const newUser = {
      id,
      memberCode: `STU-2026-${String(id).padStart(3, '0')}`,
      fullName,
      email,
      username,
      role: 'student' as UserRole,
      department,
      phone,
      address: '',
      status: 'active' as const,
      passwordHash: hashPassword(password),
      createdAt: new Date().toISOString(),
    };

    db.users.push(newUser);
    addActivity(db, 'member', `New student registered: ${fullName}`, fullName);
    saveDb(db);

    const token = createSessionToken({
      userId: newUser.id,
      role: newUser.role,
      email: newUser.email,
    });
    res.status(201).json({ token, user: toPublicUser(newUser) });
  });

  // --- Login (Admin / Librarian / Student) ---
  app.post('/api/auth/login', (req: Request, res: Response) => {
    const db = getDb();
    const identifier = sanitizeString(req.body?.identifier, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!identifier || !password) {
      res.status(400).json({ error: 'Please enter both email/username and password.' });
      return;
    }

    const user = db.users.find(
      (u) => u.email.toLowerCase() === identifier || u.username.toLowerCase() === identifier
    );
    if (!user) {
      res.status(401).json({ error: 'Invalid credentials. Please check your details and try again.' });
      return;
    }
    if (user.status !== 'active') {
      res.status(403).json({ error: 'This account is currently inactive. Contact the administrator.' });
      return;
    }

    const envPasscode = getAdminPasscode();
    let valid = false;

    if (user.role === 'admin' && envPasscode.length > 0 && verifyConstantTime(password, envPasscode)) {
      valid = true;
    } else if (user.passwordHash) {
      valid = verifyPassword(password, user.passwordHash);
    }

    if (!valid) {
      res.status(401).json({ error: 'Invalid credentials. Please check your details and try again.' });
      return;
    }

    const token = createSessionToken({
      userId: user.id,
      role: user.role,
      email: user.email,
    });
    res.json({ token, user: toPublicUser(user) });
  });

  // --- Session & Profile ---
  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const user = db.users.find((u) => u.id === req.auth?.userId);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    res.json({ user: toPublicUser(user) });
  });

  app.put('/api/auth/profile', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const user = db.users.find((u) => u.id === req.auth?.userId);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    const fullName = sanitizeString(req.body?.fullName, 120);
    const department = sanitizeString(req.body?.department, 120);
    const phone = sanitizeString(req.body?.phone, 40);
    const address = sanitizeString(req.body?.address, 255);
    const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (fullName.length >= 2) user.fullName = fullName;
    user.department = department;
    user.phone = phone;
    user.address = address;

    if (newPassword) {
      if (newPassword.length < 8) {
        res.status(400).json({ error: 'New password must be at least 8 characters long.' });
        return;
      }
      if (user.passwordHash && !verifyPassword(currentPassword, user.passwordHash)) {
        res.status(400).json({ error: 'Current password is incorrect.' });
        return;
      }
      user.passwordHash = hashPassword(newPassword);
    }

    saveDb(db);
    res.json({ user: toPublicUser(user) });
  });

  // --- Categories ---
  app.get('/api/categories', (_req: Request, res: Response) => {
    const db = getDb();
    const categories = db.categories.map((cat) => ({
      ...cat,
      bookCount: db.books.filter((b) => b.categoryId === cat.id).length,
    }));
    res.json({ categories });
  });

  app.post(
    '/api/categories',
    requireAuth,
    requireRole('admin', 'librarian'),
    (req: AuthenticatedRequest, res: Response) => {
      const db = getDb();
      const name = sanitizeString(req.body?.name, 80);
      const description = sanitizeString(req.body?.description, 220);
      if (name.length < 2) {
        res.status(400).json({ error: 'Category name is required.' });
        return;
      }
      const slug = slugify(name);
      if (db.categories.some((c) => c.slug === slug)) {
        res.status(409).json({ error: 'This category already exists.' });
        return;
      }
      const cat = { id: nextId(db.categories), name, slug, description };
      db.categories.push(cat);
      saveDb(db);
      res.status(201).json({ category: { ...cat, bookCount: 0 } });
    }
  );

  // --- Books Catalog & Management ---
  app.get('/api/books', (req: Request, res: Response) => {
    const db = getDb();
    const q = sanitizeString(req.query.q, 120).toLowerCase();
    const categoryId = req.query.categoryId ? Number(req.query.categoryId) : null;
    const categorySlug = sanitizeString(req.query.category, 60).toLowerCase();
    const availability = sanitizeString(req.query.availability, 30).toLowerCase();

    let books = [...db.books];

    if (q) {
      books = books.filter(
        (b) =>
          b.title.toLowerCase().includes(q) ||
          b.author.toLowerCase().includes(q) ||
          b.isbn.toLowerCase().includes(q) ||
          b.categoryName.toLowerCase().includes(q) ||
          b.publisher.toLowerCase().includes(q)
      );
    }
    if (categoryId && Number.isFinite(categoryId)) {
      books = books.filter((b) => b.categoryId === categoryId);
    }
    if (categorySlug && categorySlug !== 'all') {
      books = books.filter((b) => slugify(b.categoryName) === categorySlug);
    }
    if (availability === 'available') {
      books = books.filter((b) => b.availableCopies > 0);
    } else if (availability === 'unavailable') {
      books = books.filter((b) => b.availableCopies === 0);
    }

    books.sort((a, b) => a.id - b.id);
    res.json({ books });
  });

  app.get('/api/books/:id', (req: Request, res: Response) => {
    const db = getDb();
    const id = Number(req.params.id);
    const book = db.books.find((b) => b.id === id);
    if (!book) {
      res.status(404).json({ error: 'Book not found.' });
      return;
    }
    const activeReservations = db.reservations.filter(
      (r) => r.bookId === id && r.status === 'active'
    ).length;
    res.json({ book, activeReservations });
  });

  app.post(
    '/api/books',
    requireAuth,
    requireRole('admin', 'librarian'),
    (req: AuthenticatedRequest, res: Response) => {
      const db = getDb();
      const title = sanitizeString(req.body?.title, 200);
      const author = sanitizeString(req.body?.author, 160);
      const isbn = sanitizeString(req.body?.isbn, 40);
      const publisher = sanitizeString(req.body?.publisher, 160) || 'Academic Press';
      const publicationYear = Number(req.body?.publicationYear) || new Date().getFullYear();
      const quantity = Math.max(1, Math.min(500, Math.floor(Number(req.body?.quantity) || 1)));
      const categoryId = Number(req.body?.categoryId);
      const shelfLocation = sanitizeString(req.body?.shelfLocation, 40) || 'A-01';
      const description = sanitizeString(req.body?.description, 1200);
      const coverImage = sanitizeString(req.body?.coverImage, 300);
      const coverThemeRaw = sanitizeString(req.body?.coverTheme, 20) as BookCoverTheme;
      const coverTheme = COVER_THEMES.includes(coverThemeRaw) ? coverThemeRaw : 'navy';

      if (title.length < 2 || author.length < 2 || isbn.length < 5) {
        res.status(400).json({ error: 'Title, author, and a valid ISBN are required.' });
        return;
      }
      if (!isValidImageUrl(coverImage)) {
        res.status(400).json({ error: 'Invalid cover image URL.' });
        return;
      }
      if (db.books.some((b) => b.isbn.toLowerCase() === isbn.toLowerCase())) {
        res.status(409).json({ error: 'A book with this ISBN already exists.' });
        return;
      }

      const category = db.categories.find((c) => c.id === categoryId) || db.categories[0];
      const id = nextId(db.books);
      const now = new Date().toISOString();
      const newBook = {
        id,
        bookCode: `BK-${1000 + id}`,
        isbn,
        title,
        author,
        categoryId: category.id,
        categoryName: category.name,
        publisher,
        publicationYear: Math.max(1500, Math.min(2030, publicationYear)),
        quantity,
        availableCopies: quantity,
        shelfLocation,
        description,
        coverImage,
        coverTheme,
        createdAt: now,
        updatedAt: now,
      };

      db.books.push(newBook);
      const actor = db.users.find((u) => u.id === req.auth?.userId);
      addActivity(db, 'book', `New book added: ${title}`, actor?.fullName || 'Staff');
      saveDb(db);

      res.status(201).json({ book: newBook });
    }
  );

  app.put(
    '/api/books/:id',
    requireAuth,
    requireRole('admin', 'librarian'),
    (req: AuthenticatedRequest, res: Response) => {
      const db = getDb();
      const id = Number(req.params.id);
      const book = db.books.find((b) => b.id === id);
      if (!book) {
        res.status(404).json({ error: 'Book not found.' });
        return;
      }

      const title = sanitizeString(req.body?.title, 200);
      const author = sanitizeString(req.body?.author, 160);
      const isbn = sanitizeString(req.body?.isbn, 40);
      const publisher = sanitizeString(req.body?.publisher, 160);
      const publicationYear = Number(req.body?.publicationYear);
      const newQuantity = Math.floor(Number(req.body?.quantity));
      const categoryId = Number(req.body?.categoryId);
      const shelfLocation = sanitizeString(req.body?.shelfLocation, 40);
      const description = sanitizeString(req.body?.description, 1200);
      const coverImage =
        req.body?.coverImage !== undefined ? sanitizeString(req.body.coverImage, 300) : book.coverImage;
      const coverThemeRaw = sanitizeString(req.body?.coverTheme, 20) as BookCoverTheme;

      if (title.length < 2 || author.length < 2 || isbn.length < 5) {
        res.status(400).json({ error: 'Title, author, and ISBN are required.' });
        return;
      }
      if (!isValidImageUrl(coverImage)) {
        res.status(400).json({ error: 'Invalid cover image URL.' });
        return;
      }
      if (db.books.some((b) => b.id !== id && b.isbn.toLowerCase() === isbn.toLowerCase())) {
        res.status(409).json({ error: 'Another book already uses this ISBN.' });
        return;
      }

      const borrowedOut = book.quantity - book.availableCopies;
      if (!Number.isFinite(newQuantity) || newQuantity < borrowedOut || newQuantity > 500) {
        res.status(400).json({
          error: `Quantity must be between ${borrowedOut} (currently loaned out) and 500.`,
        });
        return;
      }

      const category = db.categories.find((c) => c.id === categoryId);
      if (category) {
        book.categoryId = category.id;
        book.categoryName = category.name;
      }

      book.title = title;
      book.author = author;
      book.isbn = isbn;
      book.publisher = publisher || book.publisher;
      if (Number.isFinite(publicationYear)) {
        book.publicationYear = Math.max(1500, Math.min(2030, publicationYear));
      }
      book.quantity = newQuantity;
      book.availableCopies = newQuantity - borrowedOut;
      book.shelfLocation = shelfLocation || book.shelfLocation;
      book.description = description;
      book.coverImage = coverImage;
      if (COVER_THEMES.includes(coverThemeRaw)) {
        book.coverTheme = coverThemeRaw;
      }
      book.updatedAt = new Date().toISOString();

      const actor = db.users.find((u) => u.id === req.auth?.userId);
      addActivity(db, 'book', `Updated catalog record: ${title}`, actor?.fullName || 'Staff');
      saveDb(db);

      res.json({ book });
    }
  );

  app.delete(
    '/api/books/:id',
    requireAuth,
    requireRole('admin', 'librarian'),
    (req: AuthenticatedRequest, res: Response) => {
      const db = getDb();
      const id = Number(req.params.id);
      const index = db.books.findIndex((b) => b.id === id);
      if (index === -1) {
        res.status(404).json({ error: 'Book not found.' });
        return;
      }
      const activeLoans = db.borrowingRecords.some(
        (r) => r.bookId === id && (r.status === 'borrowed' || r.status === 'overdue')
      );
      if (activeLoans) {
        res.status(409).json({
          error: 'Cannot delete this book while copies are currently checked out.',
        });
        return;
      }

      const [removed] = db.books.splice(index, 1);
      const actor = db.users.find((u) => u.id === req.auth?.userId);
      addActivity(db, 'book', `Removed book: ${removed.title}`, actor?.fullName || 'Staff');
      saveDb(db);
      res.json({ deletedId: id });
    }
  );

  // --- Secure Cover Image Upload ---
  app.post(
    '/api/uploads/cover',
    requireAuth,
    requireRole('admin', 'librarian'),
    (req: AuthenticatedRequest, res: Response) => {
      const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
      const match = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
      if (!match) {
        res.status(400).json({ error: 'Only PNG, JPEG, or WEBP images are supported.' });
        return;
      }

      const mime = match[1];
      const buffer = Buffer.from(match[2], 'base64');
      if (buffer.length > 2 * 1024 * 1024) {
        res.status(400).json({ error: 'Cover image must be 2 MB or smaller.' });
        return;
      }

      // Magic bytes validation
      const isPng = buffer.length > 8 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
      const isJpeg = buffer.length > 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
      const isWebp =
        buffer.length > 12 &&
        buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
        buffer.subarray(8, 12).toString('ascii') === 'WEBP';

      if ((mime === 'image/png' && !isPng) || (mime === 'image/jpeg' && !isJpeg) || (mime === 'image/webp' && !isWebp)) {
        res.status(400).json({ error: 'Image content does not match its declared file format.' });
        return;
      }

      const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
      const filename = `cover-${crypto.randomUUID()}.${ext}`;
      const resolved = path.resolve(UPLOADS_DIR, filename);
      if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
        res.status(400).json({ error: 'Invalid upload destination.' });
        return;
      }

      fs.writeFileSync(resolved, buffer);
      res.status(201).json({ url: `/uploads/${filename}` });
    }
  );

  // --- Dashboard Summary ---
  app.get('/api/dashboard/summary', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const userId = req.auth!.userId;
    const role = req.auth!.role;

    const enrichedLoans = db.borrowingRecords.map(enrichBorrowing);
    const totalCopies = db.books.reduce((sum, b) => sum + b.quantity, 0);
    const availableCopies = db.books.reduce((sum, b) => sum + b.availableCopies, 0);
    const totalStudents = db.users.filter((u) => u.role === 'student').length;
    const totalLibrarians = db.users.filter((u) => u.role === 'librarian').length;
    const activeLoans = enrichedLoans.filter((l) => l.status === 'borrowed' || l.status === 'overdue').length;
    const pendingRequests = enrichedLoans.filter((l) => l.status === 'pending').length;
    const returnedBooks = enrichedLoans.filter((l) => l.status === 'returned').length;
    const overdueBooks = enrichedLoans.filter((l) => l.status === 'overdue').length;
    const activeReservations = db.reservations.filter((r) => r.status === 'active').length;

    const categoryBreakdown = db.categories.map((cat) => {
      const catBooks = db.books.filter((b) => b.categoryId === cat.id);
      return {
        name: cat.name,
        count: catBooks.length,
        available: catBooks.reduce((s, b) => s + b.availableCopies, 0),
      };
    });

    const summary: DashboardSummary = {
      totalBooks: db.books.length,
      totalCopies,
      availableCopies,
      totalMembers: db.users.filter((u) => u.role !== 'admin').length,
      totalStudents,
      totalLibrarians,
      totalLoans: db.borrowingRecords.filter((l) => l.status !== 'rejected').length,
      activeLoans,
      pendingRequests,
      returnedBooks,
      overdueBooks,
      activeReservations,
      categoryBreakdown,
      recentActivities: db.activityLogs.slice(0, role === 'student' ? 6 : 10),
    };

    if (role === 'student') {
      const myLoans = enrichedLoans.filter((l) => l.userId === userId);
      summary.myBorrowedCount = myLoans.filter((l) => l.status === 'borrowed' || l.status === 'overdue').length;
      summary.myPendingReturns = myLoans.filter((l) => l.status === 'overdue' || (l.status === 'borrowed' && l.dueDate)).length;
      summary.myTotalLoans = myLoans.filter((l) => l.status !== 'rejected').length;
      summary.myPendingRequests = myLoans.filter((l) => l.status === 'pending').length;
      summary.myReservations = db.reservations.filter((r) => r.userId === userId && r.status === 'active').length;
    }

    res.json({ summary });
  });

  // --- Borrowing Records ---
  app.get('/api/borrowings', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const role = req.auth!.role;
    const userId = req.auth!.userId;
    const statusFilter = sanitizeString(req.query.status, 30).toLowerCase();

    let records = db.borrowingRecords.map(enrichBorrowing);
    if (role === 'student') {
      records = records.filter((r) => r.userId === userId);
    }
    if (statusFilter && statusFilter !== 'all') {
      if (statusFilter === 'active') {
        records = records.filter((r) => r.status === 'borrowed' || r.status === 'overdue');
      } else {
        records = records.filter((r) => r.status === statusFilter);
      }
    }

    records.sort((a, b) => new Date(b.requestDate).getTime() - new Date(a.requestDate).getTime());
    res.json({ borrowings: records });
  });

  app.post('/api/borrowings', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const role = req.auth!.role;
    const bookId = Number(req.body?.bookId);
    const targetUserId =
      role === 'student' ? req.auth!.userId : Number(req.body?.userId) || req.auth!.userId;
    const notes = sanitizeString(req.body?.notes, 250);

    const book = db.books.find((b) => b.id === bookId);
    if (!book) {
      res.status(404).json({ error: 'Selected book was not found.' });
      return;
    }
    if (book.availableCopies <= 0) {
      res.status(409).json({
        error: 'No copies are currently available for borrowing. You can place a reservation instead.',
      });
      return;
    }

    const borrower = db.users.find((u) => u.id === targetUserId);
    if (!borrower) {
      res.status(404).json({ error: 'Member account not found.' });
      return;
    }

    const duplicate = db.borrowingRecords.some(
      (r) =>
        r.bookId === bookId &&
        r.userId === targetUserId &&
        (r.status === 'pending' || r.status === 'borrowed' || r.status === 'overdue')
    );
    if (duplicate) {
      res.status(409).json({
        error: 'There is already an active loan or pending request for this book.',
      });
      return;
    }

    const autoIssue = role === 'admin' || role === 'librarian';
    const now = new Date();
    const due = new Date(now);
    due.setDate(due.getDate() + 14);
    const actor = db.users.find((u) => u.id === req.auth?.userId);

    const newRecord: BorrowingRecord = {
      id: nextId(db.borrowingRecords),
      bookId,
      userId: targetUserId,
      status: autoIssue ? 'borrowed' : 'pending',
      requestDate: now.toISOString(),
      issueDate: autoIssue ? now.toISOString() : null,
      dueDate: autoIssue ? due.toISOString() : null,
      returnDate: null,
      approvedByName: autoIssue ? actor?.fullName || 'Librarian' : null,
      notes,
    };

    if (autoIssue) {
      book.availableCopies = Math.max(0, book.availableCopies - 1);
      addActivity(db, 'loan', `New loan issued: ${book.title} to ${borrower.fullName}`, actor?.fullName || 'Librarian');
    } else {
      addActivity(db, 'loan', `Borrow request submitted: ${book.title} by ${borrower.fullName}`, borrower.fullName);
    }

    db.borrowingRecords.push(newRecord);
    saveDb(db);
    res.status(201).json({ borrowing: enrichBorrowing(newRecord) });
  });

  app.post(
    '/api/borrowings/:id/approve',
    requireAuth,
    requireRole('admin', 'librarian'),
    (req: AuthenticatedRequest, res: Response) => {
      const db = getDb();
      const id = Number(req.params.id);
      const record = db.borrowingRecords.find((r) => r.id === id);
      if (!record) {
        res.status(404).json({ error: 'Borrowing record not found.' });
        return;
      }
      if (record.status !== 'pending') {
        res.status(409).json({ error: 'Only pending requests can be approved.' });
        return;
      }

      const book = db.books.find((b) => b.id === record.bookId);
      if (!book || book.availableCopies <= 0) {
        res.status(409).json({
          error: 'Cannot approve request because no copies are currently available.',
        });
        return;
      }

      const loanDays = Math.max(3, Math.min(60, Number(req.body?.loanDays) || 14));
      const now = new Date();
      const due = new Date(now);
      due.setDate(due.getDate() + loanDays);
      const actor = db.users.find((u) => u.id === req.auth?.userId);
      const borrower = db.users.find((u) => u.id === record.userId);

      record.status = 'borrowed';
      record.issueDate = now.toISOString();
      record.dueDate = due.toISOString();
      record.approvedByName = actor?.fullName || 'Librarian';
      book.availableCopies = Math.max(0, book.availableCopies - 1);

      // Fulfill any matching active reservation for this user
      const reservation = db.reservations.find(
        (resv) => resv.bookId === record.bookId && resv.userId === record.userId && resv.status === 'active'
      );
      if (reservation) {
        reservation.status = 'fulfilled';
        reservation.fulfilledAt = now.toISOString();
      }

      addActivity(
        db,
        'loan',
        `Loan approved: ${book.title} for ${borrower?.fullName || 'Student'}`,
        actor?.fullName || 'Librarian'
      );
      saveDb(db);
      res.json({ borrowing: enrichBorrowing(record) });
    }
  );

  app.post(
    '/api/borrowings/:id/reject',
    requireAuth,
    requireRole('admin', 'librarian'),
    (req: AuthenticatedRequest, res: Response) => {
      const db = getDb();
      const id = Number(req.params.id);
      const record = db.borrowingRecords.find((r) => r.id === id);
      if (!record) {
        res.status(404).json({ error: 'Borrowing record not found.' });
        return;
      }
      if (record.status !== 'pending') {
        res.status(409).json({ error: 'Only pending requests can be rejected.' });
        return;
      }
      const actor = db.users.find((u) => u.id === req.auth?.userId);
      const reason = sanitizeString(req.body?.reason, 200);
      record.status = 'rejected';
      record.approvedByName = actor?.fullName || 'Librarian';
      if (reason) record.notes = reason;

      const book = db.books.find((b) => b.id === record.bookId);
      addActivity(
        db,
        'loan',
        `Borrow request rejected: ${book?.title || 'Book'}`,
        actor?.fullName || 'Librarian'
      );
      saveDb(db);
      res.json({ borrowing: enrichBorrowing(record) });
    }
  );

  app.post(
    '/api/borrowings/:id/return',
    requireAuth,
    requireRole('admin', 'librarian'),
    (req: AuthenticatedRequest, res: Response) => {
      const db = getDb();
      const id = Number(req.params.id);
      const record = db.borrowingRecords.find((r) => r.id === id);
      if (!record) {
        res.status(404).json({ error: 'Borrowing record not found.' });
        return;
      }
      if (record.status !== 'borrowed' && record.status !== 'overdue') {
        res.status(409).json({ error: 'This loan is not currently checked out.' });
        return;
      }

      const book = db.books.find((b) => b.id === record.bookId);
      const actor = db.users.find((u) => u.id === req.auth?.userId);
      const nowIso = new Date().toISOString();
      const conditionRaw = sanitizeString(req.body?.condition, 20);
      const condition: 'good' | 'fair' | 'damaged' =
        conditionRaw === 'fair' || conditionRaw === 'damaged' ? conditionRaw : 'good';
      const notes = sanitizeString(req.body?.notes, 250);

      const daysOverdue = computeDaysOverdue(record.dueDate, nowIso);
      const fineAmount = Number((daysOverdue * FINE_PER_DAY).toFixed(2));

      record.status = 'returned';
      record.returnDate = nowIso;
      if (book) {
        book.availableCopies = Math.min(book.quantity, book.availableCopies + 1);
      }

      const returnRow = {
        id: nextId(db.returns),
        borrowingRecordId: record.id,
        bookId: record.bookId,
        userId: record.userId,
        processedByName: actor?.fullName || 'Librarian',
        returnDate: nowIso,
        condition,
        fineAmount,
        notes,
      };
      db.returns.unshift(returnRow);

      addActivity(
        db,
        'return',
        `Book returned: ${book?.title || 'Book'}${fineAmount > 0 ? ` (Late fee $${fineAmount.toFixed(2)})` : ''}`,
        actor?.fullName || 'Librarian'
      );
      saveDb(db);
      res.json({ borrowing: enrichBorrowing(record), returnRecord: returnRow });
    }
  );

  // --- Reservations ---
  app.get('/api/reservations', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    let list = [...db.reservations];
    if (req.auth!.role === 'student') {
      list = list.filter((r) => r.userId === req.auth!.userId);
    }
    const enriched = list
      .map((r) => {
        const book = db.books.find((b) => b.id === r.bookId);
        const user = db.users.find((u) => u.id === r.userId);
        return {
          ...r,
          bookTitle: book?.title || 'Unknown Book',
          bookAuthor: book?.author || '',
          bookAvailableCopies: book?.availableCopies ?? 0,
          userName: user?.fullName || 'Member',
          userEmail: user?.email || '',
        };
      })
      .sort((a, b) => new Date(b.reservedAt).getTime() - new Date(a.reservedAt).getTime());

    res.json({ reservations: enriched });
  });

  app.post('/api/reservations', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const bookId = Number(req.body?.bookId);
    const userId = req.auth!.userId;
    const book = db.books.find((b) => b.id === bookId);
    if (!book) {
      res.status(404).json({ error: 'Book not found.' });
      return;
    }
    const exists = db.reservations.some(
      (r) => r.bookId === bookId && r.userId === userId && r.status === 'active'
    );
    if (exists) {
      res.status(409).json({ error: 'You already have an active reservation for this book.' });
      return;
    }
    const user = db.users.find((u) => u.id === userId);
    const resv = {
      id: nextId(db.reservations),
      bookId,
      userId,
      status: 'active' as const,
      reservedAt: new Date().toISOString(),
      fulfilledAt: null,
    };
    db.reservations.push(resv);
    addActivity(
      db,
      'reservation',
      `Reservation placed: ${book.title} by ${user?.fullName || 'Student'}`,
      user?.fullName || 'Student'
    );
    saveDb(db);
    res.status(201).json({ reservation: resv });
  });

  app.delete('/api/reservations/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const id = Number(req.params.id);
    const resv = db.reservations.find((r) => r.id === id);
    if (!resv) {
      res.status(404).json({ error: 'Reservation not found.' });
      return;
    }
    if (req.auth!.role === 'student' && resv.userId !== req.auth!.userId) {
      res.status(403).json({ error: 'You can only cancel your own reservations.' });
      return;
    }
    resv.status = 'cancelled';
    saveDb(db);
    res.json({ cancelledId: id });
  });

  // --- Returns History ---
  app.get(
    '/api/returns',
    requireAuth,
    requireRole('admin', 'librarian'),
    (_req: AuthenticatedRequest, res: Response) => {
      const db = getDb();
      const returns = db.returns.map((ret) => {
        const book = db.books.find((b) => b.id === ret.bookId);
        const user = db.users.find((u) => u.id === ret.userId);
        return {
          ...ret,
          bookTitle: book?.title || 'Unknown Book',
          userName: user?.fullName || 'Member',
        };
      });
      res.json({ returns });
    }
  );

  // --- Users / Members Management ---
  app.get(
    '/api/users',
    requireAuth,
    requireRole('admin', 'librarian'),
    (req: AuthenticatedRequest, res: Response) => {
      const db = getDb();
      const roleFilter = sanitizeString(req.query.role, 20).toLowerCase();
      let list = db.users.map(toPublicUser);
      if (roleFilter && roleFilter !== 'all') {
        list = list.filter((u) => u.role === roleFilter);
      }
      res.json({ users: list });
    }
  );

  app.post(
    '/api/users',
    requireAuth,
    requireRole('admin'),
    (req: AuthenticatedRequest, res: Response) => {
      const db = getDb();
      const fullName = sanitizeString(req.body?.fullName, 120);
      const email = sanitizeString(req.body?.email, 160).toLowerCase();
      const username =
        sanitizeString(req.body?.username, 60).toLowerCase() || email.split('@')[0];
      const roleRaw = sanitizeString(req.body?.role, 20);
      const role: UserRole = roleRaw === 'librarian' ? 'librarian' : 'student';
      const department = sanitizeString(req.body?.department, 120) || 'General';
      const phone = sanitizeString(req.body?.phone, 40);
      const password = typeof req.body?.password === 'string' ? req.body.password : '';

      if (fullName.length < 2 || !isValidEmail(email)) {
        res.status(400).json({ error: 'Valid name and email are required.' });
        return;
      }
      if (password.length < 8) {
        res.status(400).json({ error: 'Password must be at least 8 characters long.' });
        return;
      }
      if (db.users.some((u) => u.email.toLowerCase() === email || u.username.toLowerCase() === username)) {
        res.status(409).json({ error: 'Email or username already exists.' });
        return;
      }

      const id = nextId(db.users);
      const prefix = role === 'librarian' ? 'LIB' : 'STU-2026';
      const newUser = {
        id,
        memberCode: `${prefix}-${String(id).padStart(3, '0')}`,
        fullName,
        email,
        username,
        role,
        department,
        phone,
        address: '',
        status: 'active' as const,
        passwordHash: hashPassword(password),
        createdAt: new Date().toISOString(),
      };

      db.users.push(newUser);
      const actor = db.users.find((u) => u.id === req.auth?.userId);
      addActivity(
        db,
        'member',
        `New ${role} account created: ${fullName}`,
        actor?.fullName || 'Administrator'
      );
      saveDb(db);
      res.status(201).json({ user: toPublicUser(newUser) });
    }
  );

  app.put(
    '/api/users/:id',
    requireAuth,
    requireRole('admin'),
    (req: AuthenticatedRequest, res: Response) => {
      const db = getDb();
      const id = Number(req.params.id);
      const target = db.users.find((u) => u.id === id);
      if (!target) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }

      const fullName = sanitizeString(req.body?.fullName, 120);
      const department = sanitizeString(req.body?.department, 120);
      const phone = sanitizeString(req.body?.phone, 40);
      const statusRaw = sanitizeString(req.body?.status, 20);
      const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

      if (fullName.length >= 2) target.fullName = fullName;
      if (department) target.department = department;
      target.phone = phone;
      if (target.id !== req.auth?.userId && (statusRaw === 'active' || statusRaw === 'inactive')) {
        target.status = statusRaw;
      }
      if (newPassword) {
        if (newPassword.length < 8) {
          res.status(400).json({ error: 'Password must be at least 8 characters long.' });
          return;
        }
        target.passwordHash = hashPassword(newPassword);
      }

      saveDb(db);
      res.json({ user: toPublicUser(target) });
    }
  );

  app.delete(
    '/api/users/:id',
    requireAuth,
    requireRole('admin'),
    (req: AuthenticatedRequest, res: Response) => {
      const db = getDb();
      const id = Number(req.params.id);
      if (id === req.auth?.userId) {
        res.status(400).json({ error: 'You cannot delete your own administrator account.' });
        return;
      }
      const idx = db.users.findIndex((u) => u.id === id);
      if (idx === -1) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }
      const hasLoans = db.borrowingRecords.some(
        (r) => r.userId === id && (r.status === 'borrowed' || r.status === 'overdue')
      );
      if (hasLoans) {
        res.status(409).json({
          error: 'Cannot remove member while they have unreturned books.',
        });
        return;
      }
      db.users.splice(idx, 1);
      saveDb(db);
      res.json({ deletedId: id });
    }
  );

  // --- Activities ---
  app.get(
    '/api/activities',
    requireAuth,
    requireRole('admin', 'librarian'),
    (_req: AuthenticatedRequest, res: Response) => {
      const db = getDb();
      res.json({ activities: db.activityLogs });
    }
  );

  // --- CSV Reports ---
  app.get(
    '/api/reports/csv/:type',
    requireAuth,
    requireRole('admin', 'librarian'),
    (req: AuthenticatedRequest, res: Response) => {
      const db = getDb();
      const type = sanitizeString(req.params.type, 30);
      let csv = '';

      if (type === 'books') {
        csv = ['Book Code,ISBN,Title,Author,Category,Publisher,Year,Total Copies,Available,Shelf']
          .concat(
            db.books.map((b) =>
              [
                b.bookCode,
                b.isbn,
                b.title,
                b.author,
                b.categoryName,
                b.publisher,
                b.publicationYear,
                b.quantity,
                b.availableCopies,
                b.shelfLocation,
              ]
                .map(csvEscape)
                .join(',')
            )
          )
          .join('\n');
      } else if (type === 'loans' || type === 'overdue') {
        let rows = db.borrowingRecords.map(enrichBorrowing);
        if (type === 'overdue') rows = rows.filter((r) => r.status === 'overdue');
        csv = ['Loan ID,Book Title,Borrower,Member Code,Status,Request Date,Issue Date,Due Date,Return Date,Days Overdue,Fine ($)']
          .concat(
            rows.map((r) =>
              [
                r.id,
                r.bookTitle,
                r.borrowerName,
                r.borrowerCode,
                r.status,
                r.requestDate,
                r.issueDate || '',
                r.dueDate || '',
                r.returnDate || '',
                r.daysOverdue,
                r.estimatedFine.toFixed(2),
              ]
                .map(csvEscape)
                .join(',')
            )
          )
          .join('\n');
      } else if (type === 'members') {
        csv = ['Member Code,Full Name,Email,Username,Role,Department,Phone,Status']
          .concat(
            db.users.map((u) =>
              [u.memberCode, u.fullName, u.email, u.username, u.role, u.department, u.phone, u.status]
                .map(csvEscape)
                .join(',')
            )
          )
          .join('\n');
      } else {
        res.status(400).json({ error: 'Unknown report type.' });
        return;
      }

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="library-${type}-report.csv"`);
      res.send(csv);
    }
  );

  // --- Downloadable MySQL Schema ---
  app.get('/api/export/mysql-schema', (_req: Request, res: Response) => {
    const schemaPath = path.resolve(process.cwd(), 'database', 'library_management_db.sql');
    if (!fs.existsSync(schemaPath)) {
      res.status(404).json({ error: 'Schema file not found.' });
      return;
    }
    res.setHeader('Content-Type', 'application/sql; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="library_management_db.sql"');
    res.send(fs.readFileSync(schemaPath, 'utf8'));
  });

  // Unknown API route handler
  app.all('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Vite dev middleware or production static assets
  if (process.env.NODE_ENV === 'production' && fs.existsSync(DIST_DIR)) {
    app.use(express.static(DIST_DIR));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Library Management System server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
