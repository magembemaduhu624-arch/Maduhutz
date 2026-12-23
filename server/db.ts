import fs from 'node:fs';
import path from 'node:path';
import type {
  ActivityLog,
  Book,
  BorrowingRecord,
  Category,
  Reservation,
  ReturnRecord,
  User,
} from '../src/types.ts';

export interface StoredUser extends User {
  passwordHash: string | null;
}

export interface LibraryDatabase {
  meta: {
    adminClaimed: boolean;
    seededAt: string;
  };
  users: StoredUser[];
  categories: Category[];
  books: Book[];
  borrowingRecords: BorrowingRecord[];
  reservations: Reservation[];
  returns: ReturnRecord[];
  activityLogs: ActivityLog[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'library_db.json');

function daysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString();
}

function daysFromNow(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString();
}

function createInitialSeed(): LibraryDatabase {
  return {
    meta: {
      adminClaimed: false,
      seededAt: new Date().toISOString(),
    },
    users: [
      {
        id: 1,
        memberCode: 'ADM-001',
        fullName: 'Library Administrator',
        email: 'admin@library.edu',
        username: 'admin',
        role: 'admin',
        department: 'Library Administration',
        phone: '+255 22 241 0500',
        address: 'Main Campus, Administration Wing',
        status: 'active',
        passwordHash: null,
        createdAt: daysAgo(180),
      },
      {
        id: 2,
        memberCode: 'LIB-001',
        fullName: 'Sarah Mbeki',
        email: 'sarah.mbeki@library.edu',
        username: 'sarah.lib',
        role: 'librarian',
        department: 'Circulation & Cataloging',
        phone: '+255 713 220 410',
        address: 'Central Library, Desk 2',
        status: 'active',
        passwordHash: null,
        createdAt: daysAgo(150),
      },
      {
        id: 3,
        memberCode: 'STU-2026-001',
        fullName: 'Magembe Maduhu',
        email: 'magembe.maduhu@student.edu',
        username: 'magembe',
        role: 'student',
        department: 'Computer Science',
        phone: '+255 754 312 889',
        address: 'Hall 4, Room 218',
        status: 'active',
        passwordHash: null,
        createdAt: daysAgo(90),
      },
      {
        id: 4,
        memberCode: 'STU-2026-002',
        fullName: 'John Doe',
        email: 'john.doe@student.edu',
        username: 'johndoe',
        role: 'student',
        department: 'Information Systems',
        phone: '+255 782 440 120',
        address: 'Hall 2, Room 104',
        status: 'active',
        passwordHash: null,
        createdAt: daysAgo(60),
      },
      {
        id: 5,
        memberCode: 'STU-2026-003',
        fullName: 'Amina Hassan',
        email: 'amina.hassan@student.edu',
        username: 'amina.h',
        role: 'student',
        department: 'Software Engineering',
        phone: '+255 712 899 304',
        address: 'Hall 3, Room 312',
        status: 'active',
        passwordHash: null,
        createdAt: daysAgo(45),
      },
      {
        id: 6,
        memberCode: 'STU-2026-004',
        fullName: 'Grace Mwangi',
        email: 'grace.mwangi@student.edu',
        username: 'grace.m',
        role: 'student',
        department: 'Data Science',
        phone: '+255 765 110 742',
        address: 'Hall 1, Room 205',
        status: 'active',
        passwordHash: null,
        createdAt: daysAgo(30),
      },
      {
        id: 7,
        memberCode: 'STU-2026-005',
        fullName: 'David Kimani',
        email: 'david.kimani@student.edu',
        username: 'david.k',
        role: 'student',
        department: 'Cybersecurity',
        phone: '+255 744 652 190',
        address: 'Hall 5, Room 119',
        status: 'active',
        passwordHash: null,
        createdAt: daysAgo(21),
      },
    ],
    categories: [
      { id: 1, name: 'Programming', slug: 'programming', description: 'Software craftsmanship, algorithms, and coding languages.' },
      { id: 2, name: 'Web', slug: 'web', description: 'Frontend, backend, HTTP, and modern web standards.' },
      { id: 3, name: 'Database', slug: 'database', description: 'Relational modeling, SQL engines, and distributed storage.' },
      { id: 4, name: 'Network', slug: 'network', description: 'Computer networks, routing protocols, and internet architecture.' },
      { id: 5, name: 'AI & Data', slug: 'ai-data', description: 'Machine learning, statistics, and data engineering.' },
      { id: 6, name: 'Engineering', slug: 'engineering', description: 'Systems design, architecture, and software project management.' },
    ],
    books: [
      {
        id: 1,
        bookCode: 'BK-1001',
        isbn: '978-0132350884',
        title: 'Clean Code',
        author: 'Robert C. Martin',
        categoryId: 1,
        categoryName: 'Programming',
        publisher: 'Prentice Hall',
        publicationYear: 2008,
        quantity: 6,
        availableCopies: 4,
        shelfLocation: 'A-12',
        description: 'A handbook of agile software craftsmanship covering naming, functions, formatting, error handling, and clean object-oriented design.',
        coverImage: '/src/assets/images/cover_clean_code_1798022050210.jpg',
        coverTheme: 'navy',
        createdAt: daysAgo(120),
        updatedAt: daysAgo(5),
      },
      {
        id: 2,
        bookCode: 'BK-1002',
        isbn: '978-0071808552',
        title: 'Web Development',
        author: 'Thomas A. Powell',
        categoryId: 2,
        categoryName: 'Web',
        publisher: 'McGraw-Hill Education',
        publicationYear: 2017,
        quantity: 5,
        availableCopies: 4,
        shelfLocation: 'B-04',
        description: 'Comprehensive guide to HTML5, CSS3, responsive layouts, client-side scripting, and full-stack web architecture.',
        coverImage: '/src/assets/images/cover_web_dev_1798022052089.jpg',
        coverTheme: 'indigo',
        createdAt: daysAgo(115),
        updatedAt: daysAgo(3),
      },
      {
        id: 3,
        bookCode: 'BK-1003',
        isbn: '978-0133970777',
        title: 'Database Systems',
        author: 'Ramez Elmasri',
        categoryId: 3,
        categoryName: 'Database',
        publisher: 'Pearson',
        publicationYear: 2015,
        quantity: 4,
        availableCopies: 2,
        shelfLocation: 'C-08',
        description: 'Fundamentals of database systems including relational algebra, SQL queries, normalization, transactions, and indexing.',
        coverImage: '/src/assets/images/cover_database_sys_1798022051366.jpg',
        coverTheme: 'teal',
        createdAt: daysAgo(110),
        updatedAt: daysAgo(2),
      },
      {
        id: 4,
        bookCode: 'BK-1004',
        isbn: '978-0132126953',
        title: 'Computer Networks',
        author: 'Andrew S. Tanenbaum',
        categoryId: 4,
        categoryName: 'Network',
        publisher: 'Pearson',
        publicationYear: 2021,
        quantity: 4,
        availableCopies: 3,
        shelfLocation: 'D-02',
        description: 'Authoritative textbook covering physical, data link, network, transport, and application layer protocols.',
        coverImage: '/src/assets/images/cover_networks_1798022052878.jpg',
        coverTheme: 'slate',
        createdAt: daysAgo(105),
        updatedAt: daysAgo(8),
      },
      {
        id: 5,
        bookCode: 'BK-1005',
        isbn: '978-0262046305',
        title: 'Introduction to Algorithms',
        author: 'Thomas H. Cormen',
        categoryId: 1,
        categoryName: 'Programming',
        publisher: 'MIT Press',
        publicationYear: 2022,
        quantity: 3,
        availableCopies: 0,
        shelfLocation: 'A-01',
        description: 'Thorough reference on sorting, graph algorithms, dynamic programming, greedy methods, and computational complexity.',
        coverImage: '',
        coverTheme: 'burgundy',
        createdAt: daysAgo(95),
        updatedAt: daysAgo(1),
      },
      {
        id: 6,
        bookCode: 'BK-1006',
        isbn: '978-1491950357',
        title: 'Designing Data-Intensive Applications',
        author: 'Martin Kleppmann',
        categoryId: 3,
        categoryName: 'Database',
        publisher: "O'Reilly Media",
        publicationYear: 2017,
        quantity: 4,
        availableCopies: 3,
        shelfLocation: 'C-11',
        description: 'Deep exploration of reliability, scalability, replication, partitioning, and consistency in modern data systems.',
        coverImage: '',
        coverTheme: 'amber',
        createdAt: daysAgo(90),
        updatedAt: daysAgo(4),
      },
      {
        id: 7,
        bookCode: 'BK-1007',
        isbn: '978-0135957059',
        title: 'The Pragmatic Programmer',
        author: 'David Thomas',
        categoryId: 6,
        categoryName: 'Engineering',
        publisher: 'Addison-Wesley',
        publicationYear: 2019,
        quantity: 5,
        availableCopies: 5,
        shelfLocation: 'E-03',
        description: 'Essential lessons on software craft, maintainability, debugging, automation, and building adaptable systems.',
        coverImage: '',
        coverTheme: 'emerald',
        createdAt: daysAgo(85),
        updatedAt: daysAgo(10),
      },
      {
        id: 8,
        bookCode: 'BK-1008',
        isbn: '978-0201633610',
        title: 'Design Patterns',
        author: 'Erich Gamma',
        categoryId: 6,
        categoryName: 'Engineering',
        publisher: 'Addison-Wesley',
        publicationYear: 1994,
        quantity: 3,
        availableCopies: 2,
        shelfLocation: 'E-07',
        description: 'Classic catalog of reusable object-oriented creational, structural, and behavioral software design patterns.',
        coverImage: '',
        coverTheme: 'navy',
        createdAt: daysAgo(80),
        updatedAt: daysAgo(7),
      },
      {
        id: 9,
        bookCode: 'BK-1009',
        isbn: '978-1098125974',
        title: 'Hands-On Machine Learning',
        author: 'Aurélien Géron',
        categoryId: 5,
        categoryName: 'AI & Data',
        publisher: "O'Reilly Media",
        publicationYear: 2022,
        quantity: 4,
        availableCopies: 1,
        shelfLocation: 'F-05',
        description: 'Practical guide to building intelligent systems with scikit-learn, Keras, and deep neural networks.',
        coverImage: '',
        coverTheme: 'forest',
        createdAt: daysAgo(70),
        updatedAt: daysAgo(2),
      },
      {
        id: 10,
        bookCode: 'BK-1010',
        isbn: '978-0134685991',
        title: 'Effective Java',
        author: 'Joshua Bloch',
        categoryId: 1,
        categoryName: 'Programming',
        publisher: 'Addison-Wesley',
        publicationYear: 2018,
        quantity: 4,
        availableCopies: 4,
        shelfLocation: 'A-18',
        description: 'Best practices for writing robust, thread-safe, and idiomatic applications on the Java platform.',
        coverImage: '',
        coverTheme: 'slate',
        createdAt: daysAgo(62),
        updatedAt: daysAgo(12),
      },
      {
        id: 11,
        bookCode: 'BK-1011',
        isbn: '978-1593279509',
        title: 'Eloquent JavaScript',
        author: 'Marijn Haverbeke',
        categoryId: 2,
        categoryName: 'Web',
        publisher: 'No Starch Press',
        publicationYear: 2018,
        quantity: 6,
        availableCopies: 5,
        shelfLocation: 'B-09',
        description: 'Modern introduction to JavaScript programming, the DOM, asynchronous workflows, and Node.js applications.',
        coverImage: '',
        coverTheme: 'amber',
        createdAt: daysAgo(55),
        updatedAt: daysAgo(6),
      },
      {
        id: 12,
        bookCode: 'BK-1012',
        isbn: '978-0136042594',
        title: 'Artificial Intelligence',
        author: 'Stuart Russell',
        categoryId: 5,
        categoryName: 'AI & Data',
        publisher: 'Pearson',
        publicationYear: 2020,
        quantity: 3,
        availableCopies: 2,
        shelfLocation: 'F-01',
        description: 'Comprehensive textbook on intelligent agents, search, probabilistic reasoning, planning, and machine learning.',
        coverImage: '',
        coverTheme: 'indigo',
        createdAt: daysAgo(48),
        updatedAt: daysAgo(9),
      },
    ],
    borrowingRecords: [
      {
        id: 1,
        bookId: 1,
        userId: 3,
        status: 'borrowed',
        requestDate: daysAgo(10),
        issueDate: daysAgo(9),
        dueDate: daysFromNow(5),
        returnDate: null,
        approvedByName: 'Sarah Mbeki',
        notes: 'Semester coursework reading.',
      },
      {
        id: 2,
        bookId: 3,
        userId: 3,
        status: 'borrowed',
        requestDate: daysAgo(19),
        issueDate: daysAgo(18),
        dueDate: daysAgo(4),
        returnDate: null,
        approvedByName: 'Sarah Mbeki',
        notes: 'Database lab reference copy.',
      },
      {
        id: 3,
        bookId: 2,
        userId: 3,
        status: 'returned',
        requestDate: daysAgo(35),
        issueDate: daysAgo(34),
        dueDate: daysAgo(20),
        returnDate: daysAgo(22),
        approvedByName: 'Sarah Mbeki',
        notes: 'Returned in good condition.',
      },
      {
        id: 4,
        bookId: 5,
        userId: 4,
        status: 'borrowed',
        requestDate: daysAgo(12),
        issueDate: daysAgo(11),
        dueDate: daysFromNow(3),
        returnDate: null,
        approvedByName: 'Sarah Mbeki',
        notes: 'Exam preparation.',
      },
      {
        id: 5,
        bookId: 5,
        userId: 5,
        status: 'borrowed',
        requestDate: daysAgo(20),
        issueDate: daysAgo(19),
        dueDate: daysAgo(5),
        returnDate: null,
        approvedByName: 'Sarah Mbeki',
        notes: 'Algorithms seminar presentation.',
      },
      {
        id: 6,
        bookId: 5,
        userId: 6,
        status: 'borrowed',
        requestDate: daysAgo(6),
        issueDate: daysAgo(5),
        dueDate: daysFromNow(9),
        returnDate: null,
        approvedByName: 'Sarah Mbeki',
        notes: '',
      },
      {
        id: 7,
        bookId: 9,
        userId: 6,
        status: 'pending',
        requestDate: daysAgo(1),
        issueDate: null,
        dueDate: null,
        returnDate: null,
        approvedByName: null,
        notes: 'Requested for capstone project.',
      },
      {
        id: 8,
        bookId: 4,
        userId: 7,
        status: 'pending',
        requestDate: daysAgo(0),
        issueDate: null,
        dueDate: null,
        returnDate: null,
        approvedByName: null,
        notes: 'Networking lab week 6.',
      },
      {
        id: 9,
        bookId: 6,
        userId: 4,
        status: 'returned',
        requestDate: daysAgo(28),
        issueDate: daysAgo(27),
        dueDate: daysAgo(13),
        returnDate: daysAgo(14),
        approvedByName: 'Sarah Mbeki',
        notes: 'On-time return.',
      },
      {
        id: 10,
        bookId: 1,
        userId: 5,
        status: 'borrowed',
        requestDate: daysAgo(7),
        issueDate: daysAgo(6),
        dueDate: daysFromNow(8),
        returnDate: null,
        approvedByName: 'Sarah Mbeki',
        notes: '',
      },
    ],
    reservations: [
      {
        id: 1,
        bookId: 5,
        userId: 3,
        status: 'active',
        reservedAt: daysAgo(2),
        fulfilledAt: null,
      },
      {
        id: 2,
        bookId: 5,
        userId: 7,
        status: 'active',
        reservedAt: daysAgo(1),
        fulfilledAt: null,
      },
    ],
    returns: [
      {
        id: 1,
        borrowingRecordId: 3,
        bookId: 2,
        userId: 3,
        processedByName: 'Sarah Mbeki',
        returnDate: daysAgo(22),
        condition: 'good',
        fineAmount: 0,
        notes: 'Clean cover and intact binding.',
      },
      {
        id: 2,
        borrowingRecordId: 9,
        bookId: 6,
        userId: 4,
        processedByName: 'Sarah Mbeki',
        returnDate: daysAgo(14),
        condition: 'good',
        fineAmount: 0,
        notes: 'Returned one day before deadline.',
      },
    ],
    activityLogs: [
      {
        id: 1,
        type: 'book',
        message: 'New book added: Clean Code',
        actorName: 'Library Administrator',
        createdAt: daysAgo(0),
      },
      {
        id: 2,
        type: 'member',
        message: 'New member registered: John Doe',
        actorName: 'John Doe',
        createdAt: daysAgo(1),
      },
      {
        id: 3,
        type: 'return',
        message: 'Book returned: Web Development',
        actorName: 'Sarah Mbeki',
        createdAt: daysAgo(2),
      },
      {
        id: 4,
        type: 'loan',
        message: 'New loan issued: Database Systems',
        actorName: 'Sarah Mbeki',
        createdAt: daysAgo(3),
      },
      {
        id: 5,
        type: 'reservation',
        message: 'Waitlist reservation placed for Introduction to Algorithms',
        actorName: 'David Kimani',
        createdAt: daysAgo(4),
      },
      {
        id: 6,
        type: 'overdue',
        message: 'Overdue reminder flagged for Database Systems',
        actorName: 'System Check',
        createdAt: daysAgo(4),
      },
    ],
  };
}

let cachedDb: LibraryDatabase | null = null;

function ensureDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function getDb(): LibraryDatabase {
  if (cachedDb) return cachedDb;
  ensureDir();
  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      const parsed = JSON.parse(raw) as LibraryDatabase;
      cachedDb = parsed;
      return cachedDb;
    } catch {
      // Fallback to fresh seed if file is corrupted
    }
  }
  cachedDb = createInitialSeed();
  saveDb(cachedDb);
  return cachedDb;
}

export function saveDb(db: LibraryDatabase): void {
  ensureDir();
  cachedDb = db;
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
}

export function nextId(items: { id: number }[]): number {
  return items.reduce((max, item) => (item.id > max ? item.id : max), 0) + 1;
}

export function toPublicUser(user: StoredUser): User {
  const { passwordHash, ...rest } = user;
  return {
    ...rest,
    hasPassword: Boolean(passwordHash),
  };
}

export function addActivity(
  db: LibraryDatabase,
  type: ActivityLog['type'],
  message: string,
  actorName: string
): void {
  db.activityLogs.unshift({
    id: nextId(db.activityLogs),
    type,
    message: message.slice(0, 200),
    actorName: actorName.slice(0, 120),
    createdAt: new Date().toISOString(),
  });
  if (db.activityLogs.length > 100) {
    db.activityLogs = db.activityLogs.slice(0, 100);
  }
}

export function computeDaysOverdue(dueDate: string | null, returnDate: string | null): number {
  if (!dueDate) return 0;
  const dueMs = new Date(dueDate).getTime();
  const refMs = returnDate ? new Date(returnDate).getTime() : Date.now();
  const diff = refMs - dueMs;
  if (diff <= 0) return 0;
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

export const FINE_PER_DAY = 0.5;
