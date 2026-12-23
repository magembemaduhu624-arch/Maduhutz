import { useCallback, useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  BookMarked,
  BookOpen,
  Bookmark,
  Check,
  CheckSquare,
  ClipboardList,
  Download,
  LayoutDashboard,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { apiRequest, ApiError, downloadProtectedFile } from '../lib/api.ts';
import type {
  ActivityLog,
  Book,
  BookCoverTheme,
  BorrowingRecord,
  Category,
  DashboardSummary,
  Reservation,
  ReturnRecord,
  User,
  UserRole,
} from '../types.ts';
import { BookCover } from './BookCover.tsx';
import { DashboardShell, type NavItem } from './DashboardShell.tsx';

interface StaffDashboardProps {
  user: User;
  onLogout: () => void;
  onToast: (message: string, type?: 'success' | 'error') => void;
}

type StaffTab =
  | 'dashboard'
  | 'books'
  | 'members'
  | 'loans'
  | 'reservations'
  | 'reports'
  | 'activities';

const STATUS_STYLE: Record<string, string> = {
  pending: 'bg-amber-100 text-amber-800',
  borrowed: 'bg-sky-100 text-sky-800',
  overdue: 'bg-red-100 text-red-800',
  returned: 'bg-emerald-100 text-emerald-800',
  rejected: 'bg-slate-200 text-slate-700',
};

const COVER_THEMES: BookCoverTheme[] = [
  'navy',
  'indigo',
  'teal',
  'slate',
  'emerald',
  'burgundy',
  'amber',
  'forest',
];

function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function StaffDashboard({ user, onLogout, onToast }: StaffDashboardProps) {
  const isAdmin = user.role === 'admin';
  const [activeTab, setActiveTab] = useState<StaffTab>('dashboard');
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [books, setBooks] = useState<Book[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [members, setMembers] = useState<User[]>([]);
  const [loans, setLoans] = useState<BorrowingRecord[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [returnsList, setReturnsList] = useState<ReturnRecord[]>([]);
  const [activities, setActivities] = useState<ActivityLog[]>([]);

  // Filters
  const [bookSearch, setBookSearch] = useState('');
  const [bookCatFilter, setBookCatFilter] = useState('all');
  const [loanFilter, setLoanFilter] = useState('all');
  const [memberFilter, setMemberFilter] = useState('all');
  const [hoveredBar, setHoveredBar] = useState<string | null>(null);

  // Add/Edit Book Modal
  const [bookModalOpen, setBookModalOpen] = useState(false);
  const [editingBook, setEditingBook] = useState<Book | null>(null);
  const [bookForm, setBookForm] = useState({
    title: '',
    author: '',
    isbn: '',
    categoryId: 1,
    publisher: '',
    publicationYear: new Date().getFullYear(),
    quantity: 3,
    shelfLocation: 'A-01',
    description: '',
    coverImage: '',
    coverTheme: 'navy' as BookCoverTheme,
  });
  const [uploadingCover, setUploadingCover] = useState(false);
  const [savingBook, setSavingBook] = useState(false);

  // Delete confirmation modal
  const [bookToDelete, setBookToDelete] = useState<Book | null>(null);

  // Return modal
  const [returnTarget, setReturnTarget] = useState<BorrowingRecord | null>(null);
  const [returnCondition, setReturnCondition] = useState<'good' | 'fair' | 'damaged'>('good');
  const [returnNotes, setReturnNotes] = useState('');

  // Issue direct loan modal
  const [issueModalOpen, setIssueModalOpen] = useState(false);
  const [issueBookId, setIssueBookId] = useState<number>(0);
  const [issueUserId, setIssueUserId] = useState<number>(0);
  const [issueNotes, setIssueNotes] = useState('');

  // Add/Edit Member Modal (Admin only)
  const [memberModalOpen, setMemberModalOpen] = useState(false);
  const [memberForm, setMemberForm] = useState({
    fullName: '',
    email: '',
    username: '',
    role: 'student' as Exclude<UserRole, 'admin'>,
    department: 'Computer Science',
    phone: '',
    password: '',
  });
  const [savingMember, setSavingMember] = useState(false);

  // Add Category inline
  const [newCategoryName, setNewCategoryName] = useState('');

  const loadAll = useCallback(async () => {
    try {
      const [sumRes, booksRes, catsRes, usersRes, loansRes, resvRes, retRes, actRes] =
        await Promise.all([
          apiRequest<{ summary: DashboardSummary }>('/api/dashboard/summary'),
          apiRequest<{ books: Book[] }>('/api/books'),
          apiRequest<{ categories: Category[] }>('/api/categories'),
          apiRequest<{ users: User[] }>('/api/users'),
          apiRequest<{ borrowings: BorrowingRecord[] }>('/api/borrowings'),
          apiRequest<{ reservations: Reservation[] }>('/api/reservations'),
          apiRequest<{ returns: ReturnRecord[] }>('/api/returns'),
          apiRequest<{ activities: ActivityLog[] }>('/api/activities'),
        ]);
      setSummary(sumRes.summary);
      setBooks(booksRes.books);
      setCategories(catsRes.categories);
      setMembers(usersRes.users);
      setLoans(loansRes.borrowings);
      setReservations(resvRes.reservations);
      setReturnsList(retRes.returns);
      setActivities(actRes.activities);
    } catch (err) {
      onToast(err instanceof ApiError ? err.message : 'Unable to load dashboard data.', 'error');
    } finally {
      setLoading(false);
    }
  }, [onToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const filteredBooks = useMemo(() => {
    const q = bookSearch.trim().toLowerCase();
    return books.filter((b) => {
      if (bookCatFilter !== 'all' && b.categoryName !== bookCatFilter) return false;
      if (!q) return true;
      return (
        b.title.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q) ||
        b.isbn.toLowerCase().includes(q) ||
        b.categoryName.toLowerCase().includes(q)
      );
    });
  }, [books, bookSearch, bookCatFilter]);

  const filteredLoans = useMemo(() => {
    if (loanFilter === 'all') return loans;
    if (loanFilter === 'active') return loans.filter((l) => l.status === 'borrowed' || l.status === 'overdue');
    return loans.filter((l) => l.status === loanFilter);
  }, [loans, loanFilter]);

  const filteredMembers = useMemo(() => {
    if (memberFilter === 'all') return members;
    return members.filter((m) => m.role === memberFilter);
  }, [members, memberFilter]);

  const openAddBook = () => {
    setEditingBook(null);
    setBookForm({
      title: '',
      author: '',
      isbn: '',
      categoryId: categories[0]?.id || 1,
      publisher: '',
      publicationYear: new Date().getFullYear(),
      quantity: 3,
      shelfLocation: 'A-01',
      description: '',
      coverImage: '',
      coverTheme: 'navy',
    });
    setBookModalOpen(true);
  };

  const openEditBook = (book: Book) => {
    setEditingBook(book);
    setBookForm({
      title: book.title,
      author: book.author,
      isbn: book.isbn,
      categoryId: book.categoryId,
      publisher: book.publisher,
      publicationYear: book.publicationYear,
      quantity: book.quantity,
      shelfLocation: book.shelfLocation,
      description: book.description,
      coverImage: book.coverImage,
      coverTheme: book.coverTheme,
    });
    setBookModalOpen(true);
  };

  const handleCoverUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      onToast('Please choose an image file smaller than 2 MB.', 'error');
      return;
    }
    setUploadingCover(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Failed to read file'));
        reader.readAsDataURL(file);
      });
      const res = await apiRequest<{ url: string }>('/api/uploads/cover', {
        method: 'POST',
        body: JSON.stringify({ dataUrl }),
      });
      setBookForm((prev) => ({ ...prev, coverImage: res.url }));
      onToast('Cover image uploaded.');
    } catch (err) {
      onToast(err instanceof ApiError ? err.message : 'Image upload failed.', 'error');
    } finally {
      setUploadingCover(false);
    }
  };

  const handleSaveBook = async (e: FormEvent) => {
    e.preventDefault();
    setSavingBook(true);
    try {
      if (editingBook) {
        await apiRequest(`/api/books/${editingBook.id}`, {
          method: 'PUT',
          body: JSON.stringify(bookForm),
        });
        onToast(`Updated "${bookForm.title}".`);
      } else {
        await apiRequest('/api/books', {
          method: 'POST',
          body: JSON.stringify(bookForm),
        });
        onToast(`Added "${bookForm.title}" to the library catalog.`);
      }
      setBookModalOpen(false);
      await loadAll();
    } catch (err) {
      onToast(err instanceof ApiError ? err.message : 'Could not save book.', 'error');
    } finally {
      setSavingBook(false);
    }
  };

  const handleConfirmDeleteBook = async () => {
    if (!bookToDelete) return;
    try {
      await apiRequest(`/api/books/${bookToDelete.id}`, { method: 'DELETE' });
      onToast(`Removed "${bookToDelete.title}" from the catalog.`);
      setBookToDelete(null);
      await loadAll();
    } catch (err) {
      onToast(err instanceof ApiError ? err.message : 'Cannot delete book.', 'error');
    }
  };

  const handleApproveLoan = async (id: number) => {
    try {
      await apiRequest(`/api/borrowings/${id}/approve`, {
        method: 'POST',
        body: JSON.stringify({ loanDays: 14 }),
      });
      onToast('Borrow request approved and copy issued (14-day loan).');
      await loadAll();
    } catch (err) {
      onToast(err instanceof ApiError ? err.message : 'Could not approve request.', 'error');
    }
  };

  const handleRejectLoan = async (id: number) => {
    try {
      await apiRequest(`/api/borrowings/${id}/reject`, {
        method: 'POST',
        body: JSON.stringify({ reason: 'Request declined by library desk.' }),
      });
      onToast('Borrow request rejected.');
      await loadAll();
    } catch (err) {
      onToast(err instanceof ApiError ? err.message : 'Could not reject request.', 'error');
    }
  };

  const handleProcessReturn = async (e: FormEvent) => {
    e.preventDefault();
    if (!returnTarget) return;
    try {
      await apiRequest(`/api/borrowings/${returnTarget.id}/return`, {
        method: 'POST',
        body: JSON.stringify({ condition: returnCondition, notes: returnNotes }),
      });
      onToast(`Return recorded for "${returnTarget.bookTitle}".`);
      setReturnTarget(null);
      setReturnCondition('good');
      setReturnNotes('');
      await loadAll();
    } catch (err) {
      onToast(err instanceof ApiError ? err.message : 'Could not record return.', 'error');
    }
  };

  const handleIssueDirectLoan = async (e: FormEvent) => {
    e.preventDefault();
    if (!issueBookId || !issueUserId) return;
    try {
      await apiRequest('/api/borrowings', {
        method: 'POST',
        body: JSON.stringify({ bookId: issueBookId, userId: issueUserId, notes: issueNotes }),
      });
      onToast('Book issued directly to member.');
      setIssueModalOpen(false);
      setIssueNotes('');
      await loadAll();
    } catch (err) {
      onToast(err instanceof ApiError ? err.message : 'Could not issue book.', 'error');
    }
  };

  const handleCreateMember = async (e: FormEvent) => {
    e.preventDefault();
    setSavingMember(true);
    try {
      await apiRequest('/api/users', {
        method: 'POST',
        body: JSON.stringify(memberForm),
      });
      onToast(`Created ${memberForm.role} account for ${memberForm.fullName}.`);
      setMemberModalOpen(false);
      setMemberForm({
        fullName: '',
        email: '',
        username: '',
        role: 'student',
        department: 'Computer Science',
        phone: '',
        password: '',
      });
      await loadAll();
    } catch (err) {
      onToast(err instanceof ApiError ? err.message : 'Could not create account.', 'error');
    } finally {
      setSavingMember(false);
    }
  };

  const handleToggleMemberStatus = async (member: User) => {
    const nextStatus = member.status === 'active' ? 'inactive' : 'active';
    try {
      await apiRequest(`/api/users/${member.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          fullName: member.fullName,
          department: member.department,
          phone: member.phone,
          status: nextStatus,
        }),
      });
      onToast(`${member.fullName} marked as ${nextStatus}.`);
      await loadAll();
    } catch (err) {
      onToast(err instanceof ApiError ? err.message : 'Unable to update status.', 'error');
    }
  };

  const handleDeleteMember = async (member: User) => {
    try {
      await apiRequest(`/api/users/${member.id}`, { method: 'DELETE' });
      onToast(`Removed ${member.fullName}.`);
      await loadAll();
    } catch (err) {
      onToast(err instanceof ApiError ? err.message : 'Cannot remove member.', 'error');
    }
  };

  const handleAddCategory = async (e: FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    try {
      await apiRequest('/api/categories', {
        method: 'POST',
        body: JSON.stringify({ name: newCategoryName.trim() }),
      });
      setNewCategoryName('');
      onToast('Category added.');
      await loadAll();
    } catch (err) {
      onToast(err instanceof ApiError ? err.message : 'Could not add category.', 'error');
    }
  };

  const handleExportCsv = async (type: 'books' | 'loans' | 'overdue' | 'members') => {
    try {
      await downloadProtectedFile(`/api/reports/csv/${type}`, `library-${type}-report.csv`);
      onToast(`Downloaded library-${type}-report.csv`);
    } catch (err) {
      onToast(err instanceof ApiError ? err.message : 'Export failed.', 'error');
    }
  };

  // Bar Chart data matching Screen 5 colors: Blue, Green, Orange, Purple
  const chartSeries = isAdmin
    ? [
        { label: 'Books', value: summary?.totalCopies ?? 0, color: '#1565d8' },
        { label: 'Members', value: summary?.totalMembers ?? 0, color: '#16a34a' },
        { label: 'Loans', value: summary?.totalLoans ?? 0, color: '#ea8c00' },
        { label: 'Returns', value: summary?.returnedBooks ?? 0, color: '#7c3aed' },
      ]
    : [
        { label: 'Pending', value: summary?.pendingRequests ?? 0, color: '#ea8c00' },
        { label: 'Active', value: summary?.activeLoans ?? 0, color: '#1565d8' },
        { label: 'Overdue', value: summary?.overdueBooks ?? 0, color: '#dc2626' },
        { label: 'Returns', value: summary?.returnedBooks ?? 0, color: '#16a34a' },
      ];
  const chartMax = Math.max(10, ...chartSeries.map((s) => s.value));
  const roundedMax = Math.ceil(chartMax / 10) * 10;

  const navItems: NavItem[] = [
    { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'books', label: 'Manage Books', icon: <BookOpen className="w-4 h-4" /> },
    { id: 'members', label: isAdmin ? 'Manage Members' : 'Members Directory', icon: <Users className="w-4 h-4" /> },
    {
      id: 'loans',
      label: isAdmin ? 'View Loans' : 'Approve & Return',
      icon: <BookMarked className="w-4 h-4" />,
      badge: summary?.pendingRequests || 0,
    },
    { id: 'reservations', label: 'Reservations', icon: <Bookmark className="w-4 h-4" /> },
    { id: 'reports', label: 'Reports', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'activities', label: 'Activities', icon: <Activity className="w-4 h-4" /> },
  ];

  return (
    <DashboardShell
      user={user}
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={(id) => setActiveTab(id as StaffTab)}
      onLogout={onLogout}
    >
      {loading ? (
        <div className="space-y-6 animate-pulse">
          <div className="h-8 w-56 bg-slate-200 rounded" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-24 bg-white border border-slate-200 rounded-lg" />
            ))}
          </div>
          <div className="h-72 bg-white border border-slate-200 rounded-lg" />
        </div>
      ) : (
        <>
          {/* ADMIN / LIBRARIAN OVERVIEW — matches Screen 5 */}
          {activeTab === 'dashboard' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <h1 className="font-display text-2xl font-bold text-[#0b2241]">
                  {isAdmin ? 'Admin Dashboard' : 'Librarian Dashboard'}
                </h1>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={openAddBook}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#1565d8] hover:bg-[#0f52b3] rounded-md transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add Book</span>
                  </button>
                </div>
              </div>

              {/* 4 KPI Cards Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {isAdmin ? (
                  <>
                    <div className="bg-white border border-slate-200 rounded-lg p-5 flex items-center gap-4">
                      <div className="w-12 h-12 rounded-lg bg-[#1565d8] text-white flex items-center justify-center shrink-0">
                        <BookOpen className="w-6 h-6" />
                      </div>
                      <div>
                        <p className="text-xs font-medium text-slate-500">Total Books</p>
                        <p className="font-display text-2xl font-bold text-[#0b2241] tabular-nums">
                          {summary?.totalBooks ?? 0}
                        </p>
                        <p className="text-[11px] text-slate-400 tabular-nums">
                          {summary?.totalCopies ?? 0} total copies
                        </p>
                      </div>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-lg p-5 flex items-center gap-4">
                      <div className="w-12 h-12 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
                        <Users className="w-6 h-6" />
                      </div>
                      <div>
                        <p className="text-xs font-medium text-slate-500">Total Members</p>
                        <p className="font-display text-2xl font-bold text-[#0b2241] tabular-nums">
                          {summary?.totalMembers ?? 0}
                        </p>
                        <p className="text-[11px] text-slate-400 tabular-nums">
                          {summary?.totalStudents ?? 0} students · {summary?.totalLibrarians ?? 0} staff
                        </p>
                      </div>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-lg p-5 flex items-center gap-4">
                      <div className="w-12 h-12 rounded-lg bg-amber-500 text-white flex items-center justify-center shrink-0">
                        <BookMarked className="w-6 h-6" />
                      </div>
                      <div>
                        <p className="text-xs font-medium text-slate-500">Total Loans</p>
                        <p className="font-display text-2xl font-bold text-[#0b2241] tabular-nums">
                          {summary?.totalLoans ?? 0}
                        </p>
                        <p className="text-[11px] text-slate-400 tabular-nums">
                          {summary?.pendingRequests ?? 0} pending approval
                        </p>
                      </div>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-lg p-5 flex items-center gap-4">
                      <div className="w-12 h-12 rounded-lg bg-violet-600 text-white flex items-center justify-center shrink-0">
                        <CheckSquare className="w-6 h-6" />
                      </div>
                      <div>
                        <p className="text-xs font-medium text-slate-500">Returned Books</p>
                        <p className="font-display text-2xl font-bold text-[#0b2241] tabular-nums">
                          {summary?.returnedBooks ?? 0}
                        </p>
                        <p className="text-[11px] text-slate-400 tabular-nums">
                          {summary?.overdueBooks ?? 0} overdue
                        </p>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="bg-white border border-slate-200 rounded-lg p-5 flex items-center gap-4">
                      <div className="w-12 h-12 rounded-lg bg-amber-500 text-white flex items-center justify-center shrink-0">
                        <ClipboardList className="w-6 h-6" />
                      </div>
                      <div>
                        <p className="text-xs font-medium text-slate-500">Pending Requests</p>
                        <p className="font-display text-2xl font-bold text-[#0b2241] tabular-nums">
                          {summary?.pendingRequests ?? 0}
                        </p>
                      </div>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-lg p-5 flex items-center gap-4">
                      <div className="w-12 h-12 rounded-lg bg-[#1565d8] text-white flex items-center justify-center shrink-0">
                        <BookMarked className="w-6 h-6" />
                      </div>
                      <div>
                        <p className="text-xs font-medium text-slate-500">Active Loans</p>
                        <p className="font-display text-2xl font-bold text-[#0b2241] tabular-nums">
                          {summary?.activeLoans ?? 0}
                        </p>
                      </div>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-lg p-5 flex items-center gap-4">
                      <div className="w-12 h-12 rounded-lg bg-red-600 text-white flex items-center justify-center shrink-0">
                        <AlertTriangle className="w-6 h-6" />
                      </div>
                      <div>
                        <p className="text-xs font-medium text-slate-500">Overdue Books</p>
                        <p className="font-display text-2xl font-bold text-[#0b2241] tabular-nums">
                          {summary?.overdueBooks ?? 0}
                        </p>
                      </div>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-lg p-5 flex items-center gap-4">
                      <div className="w-12 h-12 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
                        <CheckSquare className="w-6 h-6" />
                      </div>
                      <div>
                        <p className="text-xs font-medium text-slate-500">Returned Books</p>
                        <p className="font-display text-2xl font-bold text-[#0b2241] tabular-nums">
                          {summary?.returnedBooks ?? 0}
                        </p>
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* 2-Column Split: Library Statistics Chart + Recent Activities */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                <section className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6 flex flex-col">
                  <h2 className="font-display font-bold text-base text-[#0b2241] mb-6">
                    Library Statistics
                  </h2>
                  <div className="relative flex-1 min-h-[240px] flex items-end gap-4 sm:gap-8 pl-10 pr-2 pb-8 pt-4">
                    {/* Horizontal grid lines */}
                    {[0, 0.25, 0.5, 0.75, 1].map((step) => {
                      const val = Math.round(roundedMax * step);
                      return (
                        <div
                          key={step}
                          className="absolute inset-x-0 flex items-center pointer-events-none"
                          style={{ bottom: `${step * 78 + 14}%` }}
                        >
                          <span className="w-8 text-right pr-2 text-xs text-slate-400 tabular-nums">
                            {val}
                          </span>
                          <div className="flex-1 h-px bg-slate-100" />
                        </div>
                      );
                    })}

                    {/* Bars */}
                    {chartSeries.map((item) => {
                      const heightPct = Math.max(4, (item.value / roundedMax) * 100);
                      const isHovered = hoveredBar === item.label;
                      return (
                        <div
                          key={item.label}
                          onMouseEnter={() => setHoveredBar(item.label)}
                          onMouseLeave={() => setHoveredBar(null)}
                          className="relative z-10 flex-1 h-full flex flex-col items-center justify-end"
                        >
                          <div
                            className={`mb-1.5 text-xs font-bold tabular-nums transition-opacity ${
                              isHovered ? 'text-[#0b2241] opacity-100' : 'text-slate-600 opacity-90'
                            }`}
                          >
                            {item.value}
                          </div>
                          <div
                            className="w-full max-w-[68px] rounded-t-md transition-transform duration-150"
                            style={{
                              height: `${Math.min(100, heightPct)}%`,
                              backgroundColor: item.color,
                              transform: isHovered ? 'scaleY(1.03)' : 'scaleY(1)',
                              transformOrigin: 'bottom',
                            }}
                          />
                          <span className="mt-2.5 text-xs font-semibold text-slate-600 whitespace-nowrap">
                            {item.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </section>

                <section className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6 flex flex-col">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="font-display font-bold text-base text-[#0b2241]">
                      Recent Activities
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('activities')}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#1565d8] hover:underline cursor-pointer"
                    >
                      <span>View All</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <ul className="space-y-3.5 flex-1">
                    {activities.slice(0, 6).map((act) => (
                      <li key={act.id} className="text-sm pb-3 border-b border-slate-100 last:border-0 last:pb-0">
                        <p className="text-[#0f1f38] font-medium leading-snug">{act.message}</p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {act.actorName} · {formatDate(act.createdAt)}
                        </p>
                      </li>
                    ))}
                  </ul>
                </section>
              </div>
            </div>
          )}

          {/* MANAGE BOOKS — matches Screen 6 */}
          {activeTab === 'books' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <h1 className="font-display text-2xl font-bold text-[#0b2241]">Manage Books</h1>
                <button
                  type="button"
                  onClick={openAddBook}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#1565d8] hover:bg-[#0f52b3] rounded-md transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Book</span>
                </button>
              </div>

              <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col md:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={bookSearch}
                    onChange={(e) => setBookSearch(e.target.value)}
                    placeholder="Search by title, author, ISBN, or category..."
                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:ring-2 focus:ring-[#1565d8]/30 focus:border-[#1565d8]"
                  />
                </div>
                <select
                  value={bookCatFilter}
                  onChange={(e) => setBookCatFilter(e.target.value)}
                  className="px-3 py-2 text-sm border border-slate-300 rounded-md bg-white outline-none focus:ring-2 focus:ring-[#1565d8]/30 focus:border-[#1565d8]"
                >
                  <option value="all">All Categories</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.name}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 text-xs font-semibold text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="px-4 py-3">#</th>
                        <th className="px-4 py-3">Title</th>
                        <th className="px-4 py-3">Author</th>
                        <th className="px-4 py-3">Category</th>
                        <th className="px-4 py-3">ISBN</th>
                        <th className="px-4 py-3 text-right">Copies</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredBooks.map((book, idx) => (
                        <tr key={book.id} className="hover:bg-slate-50">
                          <td className="px-4 py-3 text-slate-500 tabular-nums">{idx + 1}</td>
                          <td className="px-4 py-3">
                            <p className="font-semibold text-[#0b2241]">{book.title}</p>
                            <p className="text-xs text-slate-500 tabular-nums">
                              {book.bookCode} · Shelf {book.shelfLocation}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-slate-700">{book.author}</td>
                          <td className="px-4 py-3 text-slate-700">{book.categoryName}</td>
                          <td className="px-4 py-3 font-mono text-xs text-slate-600 tabular-nums">
                            {book.isbn}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums font-medium">
                            {book.availableCopies}/{book.quantity}
                          </td>
                          <td className="px-4 py-3">
                            {book.availableCopies === 0 ? (
                              <span className="inline-block px-2.5 py-0.5 text-xs font-semibold rounded bg-red-100 text-red-800">
                                Out of Stock
                              </span>
                            ) : book.availableCopies <= 1 ? (
                              <span className="inline-block px-2.5 py-0.5 text-xs font-semibold rounded bg-amber-100 text-amber-800">
                                Low Stock
                              </span>
                            ) : (
                              <span className="inline-block px-2.5 py-0.5 text-xs font-semibold rounded bg-emerald-600 text-white">
                                Available
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => openEditBook(book)}
                                className="p-2 rounded bg-[#1565d8] hover:bg-[#0f52b3] text-white transition-colors cursor-pointer"
                                title="Edit book"
                                aria-label={`Edit ${book.title}`}
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setBookToDelete(book)}
                                className="p-2 rounded bg-red-600 hover:bg-red-700 text-white transition-colors cursor-pointer"
                                title="Delete book"
                                aria-label={`Delete ${book.title}`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Quick Add Category */}
              <form
                onSubmit={handleAddCategory}
                className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center gap-3"
              >
                <span className="text-sm font-semibold text-[#0b2241] whitespace-nowrap">
                  Add Category:
                </span>
                <input
                  type="text"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  placeholder="e.g. Cybersecurity, Mathematics..."
                  className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:ring-2 focus:ring-[#1565d8]/30 focus:border-[#1565d8]"
                />
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-semibold text-white bg-[#0b2241] hover:bg-[#11305a] rounded-md transition-colors cursor-pointer"
                >
                  Save Category
                </button>
              </form>
            </div>
          )}

          {/* VIEW LOANS / APPROVE & RETURN */}
          {activeTab === 'loans' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <h1 className="font-display text-2xl font-bold text-[#0b2241]">
                  Borrowing & Return Records
                </h1>
                <button
                  type="button"
                  onClick={() => {
                    const firstAvail = books.find((b) => b.availableCopies > 0);
                    const firstStu = members.find((m) => m.role === 'student');
                    setIssueBookId(firstAvail?.id || 0);
                    setIssueUserId(firstStu?.id || 0);
                    setIssueModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#1565d8] hover:bg-[#0f52b3] rounded-md transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Issue Book</span>
                </button>
              </div>

              <div className="flex items-center gap-1 bg-white border border-slate-200 p-1 rounded-lg overflow-x-auto w-fit max-w-full">
                {(['all', 'pending', 'active', 'overdue', 'returned', 'rejected'] as const).map(
                  (st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setLoanFilter(st)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md capitalize transition-colors whitespace-nowrap cursor-pointer ${
                        loanFilter === st
                          ? 'bg-[#1565d8] text-white'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {st}
                    </button>
                  )
                )}
              </div>

              <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 text-xs font-semibold text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="px-4 py-3">Book</th>
                        <th className="px-4 py-3">Member</th>
                        <th className="px-4 py-3">Issue / Req Date</th>
                        <th className="px-4 py-3">Due Date</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Fine</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredLoans.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-12 text-center text-slate-500">
                            No borrowing records match this filter.
                          </td>
                        </tr>
                      ) : (
                        filteredLoans.map((loan) => (
                          <tr key={loan.id} className="hover:bg-slate-50">
                            <td className="px-4 py-3">
                              <p className="font-semibold text-[#0b2241]">{loan.bookTitle}</p>
                              <p className="font-mono text-[11px] text-slate-500">
                                {loan.bookIsbn}
                              </p>
                            </td>
                            <td className="px-4 py-3">
                              <p className="font-medium text-slate-800">{loan.borrowerName}</p>
                              <p className="text-xs text-slate-500">{loan.borrowerCode}</p>
                            </td>
                            <td className="px-4 py-3 text-slate-600 tabular-nums whitespace-nowrap">
                              {formatDate(loan.issueDate || loan.requestDate)}
                            </td>
                            <td className="px-4 py-3 text-slate-600 tabular-nums whitespace-nowrap">
                              {formatDate(loan.dueDate)}
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`inline-block px-2.5 py-0.5 text-xs font-semibold rounded capitalize ${
                                  STATUS_STYLE[loan.status] || 'bg-slate-100 text-slate-700'
                                }`}
                              >
                                {loan.status}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                              {loan.estimatedFine && loan.estimatedFine > 0 ? (
                                <span className="text-red-700 font-semibold">
                                  ${loan.estimatedFine.toFixed(2)}
                                </span>
                              ) : (
                                <span className="text-slate-400">$0.00</span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-right whitespace-nowrap">
                              {loan.status === 'pending' && (
                                <div className="inline-flex gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => handleApproveLoan(loan.id)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded cursor-pointer"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                    <span>Approve</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleRejectLoan(loan.id)}
                                    className="px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-slate-200 hover:bg-slate-300 rounded cursor-pointer"
                                  >
                                    Reject
                                  </button>
                                </div>
                              )}
                              {(loan.status === 'borrowed' || loan.status === 'overdue') && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setReturnTarget(loan);
                                    setReturnCondition('good');
                                    setReturnNotes('');
                                  }}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-[#1565d8] hover:bg-[#0f52b3] rounded cursor-pointer"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                  <span>Return</span>
                                </button>
                              )}
                              {loan.status === 'returned' && (
                                <span className="text-xs text-slate-400">
                                  {formatDate(loan.returnDate)}
                                </span>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Recent Returns Log */}
              <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200">
                  <h2 className="font-display font-bold text-sm text-[#0b2241]">
                    Completed Returns History
                  </h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 text-xs font-semibold text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="px-4 py-2.5">Book</th>
                        <th className="px-4 py-2.5">Member</th>
                        <th className="px-4 py-2.5">Return Date</th>
                        <th className="px-4 py-2.5">Condition</th>
                        <th className="px-4 py-2.5 text-right">Fine Paid</th>
                        <th className="px-4 py-2.5">Processed By</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {returnsList.slice(0, 8).map((r) => (
                        <tr key={r.id}>
                          <td className="px-4 py-2.5 font-medium text-[#0b2241]">{r.bookTitle}</td>
                          <td className="px-4 py-2.5 text-slate-600">{r.userName}</td>
                          <td className="px-4 py-2.5 text-slate-600 tabular-nums">
                            {formatDate(r.returnDate)}
                          </td>
                          <td className="px-4 py-2.5 capitalize text-slate-700">{r.condition}</td>
                          <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums">
                            ${Number(r.fineAmount || 0).toFixed(2)}
                          </td>
                          <td className="px-4 py-2.5 text-slate-500">{r.processedByName}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* MANAGE MEMBERS */}
          {activeTab === 'members' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <h1 className="font-display text-2xl font-bold text-[#0b2241]">
                  {isAdmin ? 'Manage Members & Librarians' : 'Members Directory'}
                </h1>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => setMemberModalOpen(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#1565d8] hover:bg-[#0f52b3] rounded-md transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add Member</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1 bg-white border border-slate-200 p-1 rounded-lg w-fit">
                {(['all', 'student', 'librarian', 'admin'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setMemberFilter(r)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md capitalize cursor-pointer ${
                      memberFilter === r
                        ? 'bg-[#1565d8] text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>

              <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 text-xs font-semibold text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="px-4 py-3">Member ID</th>
                        <th className="px-4 py-3">Full Name</th>
                        <th className="px-4 py-3">Email</th>
                        <th className="px-4 py-3">Role</th>
                        <th className="px-4 py-3">Department</th>
                        <th className="px-4 py-3">Status</th>
                        {isAdmin && <th className="px-4 py-3 text-right">Actions</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredMembers.map((m) => (
                        <tr key={m.id} className="hover:bg-slate-50">
                          <td className="px-4 py-3 font-mono text-xs text-slate-600">
                            {m.memberCode}
                          </td>
                          <td className="px-4 py-3 font-semibold text-[#0b2241]">{m.fullName}</td>
                          <td className="px-4 py-3 text-slate-600">{m.email}</td>
                          <td className="px-4 py-3 capitalize font-medium text-slate-700">
                            {m.role}
                          </td>
                          <td className="px-4 py-3 text-slate-600">{m.department}</td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-block px-2 py-0.5 text-xs font-semibold rounded capitalize ${
                                m.status === 'active'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-slate-200 text-slate-700'
                              }`}
                            >
                              {m.status}
                            </span>
                          </td>
                          {isAdmin && (
                            <td className="px-4 py-3 text-right whitespace-nowrap">
                              {m.id !== user.id && (
                                <div className="inline-flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => handleToggleMemberStatus(m)}
                                    className="px-2.5 py-1 text-xs font-semibold bg-[#ebf2fa] text-[#0b2241] hover:bg-[#d9e5f3] rounded cursor-pointer"
                                  >
                                    {m.status === 'active' ? 'Deactivate' : 'Activate'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteMember(m)}
                                    className="p-1.5 text-white bg-red-600 hover:bg-red-700 rounded cursor-pointer"
                                    title="Remove member"
                                    aria-label={`Remove ${m.fullName}`}
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              )}
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* RESERVATIONS */}
          {activeTab === 'reservations' && (
            <div className="space-y-6">
              <h1 className="font-display text-2xl font-bold text-[#0b2241]">
                Book Reservations Queue
              </h1>
              <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 text-xs font-semibold text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="px-5 py-3">Book Title</th>
                        <th className="px-4 py-3">Student</th>
                        <th className="px-4 py-3">Reserved Date</th>
                        <th className="px-4 py-3">Available Copies</th>
                        <th className="px-4 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {reservations.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-12 text-center text-slate-500">
                            No reservations in the queue.
                          </td>
                        </tr>
                      ) : (
                        reservations.map((r) => (
                          <tr key={r.id}>
                            <td className="px-5 py-3 font-semibold text-[#0b2241]">
                              {r.bookTitle}
                            </td>
                            <td className="px-4 py-3 text-slate-700">
                              {r.userName} · <span className="text-xs text-slate-500">{r.userEmail}</span>
                            </td>
                            <td className="px-4 py-3 text-slate-600 tabular-nums">
                              {formatDate(r.reservedAt)}
                            </td>
                            <td className="px-4 py-3 tabular-nums text-slate-700">
                              {r.bookAvailableCopies}
                            </td>
                            <td className="px-4 py-3 capitalize text-xs font-semibold">
                              <span
                                className={`px-2 py-0.5 rounded ${
                                  r.status === 'active'
                                    ? 'bg-amber-100 text-amber-800'
                                    : r.status === 'fulfilled'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                {r.status}
                              </span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* REPORTS */}
          {activeTab === 'reports' && (
            <div className="space-y-6">
              <h1 className="font-display text-2xl font-bold text-[#0b2241]">
                Library Reports & Exports
              </h1>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {[
                  {
                    type: 'books' as const,
                    title: 'Books Catalog',
                    desc: 'Complete inventory with ISBN, shelf location, and copies.',
                  },
                  {
                    type: 'loans' as const,
                    title: 'Borrowing History',
                    desc: 'All pending, active, returned, and rejected loan records.',
                  },
                  {
                    type: 'overdue' as const,
                    title: 'Overdue Audit',
                    desc: 'Loans past their return date with calculated late fees.',
                  },
                  {
                    type: 'members' as const,
                    title: 'Members Directory',
                    desc: 'Students, librarians, departments, and account status.',
                  },
                ].map((rep) => (
                  <div
                    key={rep.type}
                    className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between"
                  >
                    <div>
                      <h2 className="font-display font-bold text-[#0b2241] text-base">
                        {rep.title}
                      </h2>
                      <p className="text-sm text-slate-600 mt-1.5">{rep.desc}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleExportCsv(rep.type)}
                      className="mt-5 w-full py-2 px-3 bg-[#1565d8] hover:bg-[#0f52b3] text-white text-xs font-semibold rounded-md inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download CSV</span>
                    </button>
                  </div>
                ))}
              </div>

              <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                  <h2 className="font-display font-bold text-base text-[#0b2241]">
                    Inventory by Subject Category
                  </h2>
                  <a
                    href="/api/export/mysql-schema"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1565d8] hover:underline"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>MySQL Schema (.sql)</span>
                  </a>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 text-xs font-semibold text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="px-5 py-3">Category</th>
                        <th className="px-4 py-3 text-right">Titles</th>
                        <th className="px-4 py-3 text-right">Available Copies</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {summary?.categoryBreakdown.map((row) => (
                        <tr key={row.name}>
                          <td className="px-5 py-3 font-medium text-[#0b2241]">{row.name}</td>
                          <td className="px-4 py-3 text-right tabular-nums">{row.count}</td>
                          <td className="px-4 py-3 text-right tabular-nums font-semibold text-emerald-700">
                            {row.available}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ACTIVITIES LOG */}
          {activeTab === 'activities' && (
            <div className="space-y-6">
              <h1 className="font-display text-2xl font-bold text-[#0b2241]">
                Recent Activity Log
              </h1>
              <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-100">
                {activities.map((act) => (
                  <div
                    key={act.id}
                    className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div>
                      <p className="text-sm font-medium text-[#0b2241]">{act.message}</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {act.actorName} · <span className="capitalize">{act.type}</span>
                      </p>
                    </div>
                    <span className="text-xs text-slate-400 tabular-nums shrink-0">
                      {formatDate(act.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {/* ADD / EDIT BOOK MODAL */}
      {bookModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setBookModalOpen(false)}
        >
          <div
            className="w-full max-w-2xl bg-white rounded-xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-[#0b2241] text-white flex items-center justify-between">
              <h2 className="font-display font-semibold text-base">
                {editingBook ? 'Edit Book Record' : 'Add New Book'}
              </h2>
              <button
                type="button"
                onClick={() => setBookModalOpen(false)}
                className="p-1 text-white/80 hover:text-white cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveBook} className="p-6 overflow-y-auto space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Book Title
                  </label>
                  <input
                    type="text"
                    required
                    value={bookForm.title}
                    onChange={(e) => setBookForm({ ...bookForm, title: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Author</label>
                  <input
                    type="text"
                    required
                    value={bookForm.author}
                    onChange={(e) => setBookForm({ ...bookForm, author: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">ISBN</label>
                  <input
                    type="text"
                    required
                    value={bookForm.isbn}
                    onChange={(e) => setBookForm({ ...bookForm, isbn: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Category
                  </label>
                  <select
                    value={bookForm.categoryId}
                    onChange={(e) =>
                      setBookForm({ ...bookForm, categoryId: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                  >
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Publisher
                  </label>
                  <input
                    type="text"
                    value={bookForm.publisher}
                    onChange={(e) => setBookForm({ ...bookForm, publisher: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Year</label>
                    <input
                      type="number"
                      min={1500}
                      max={2030}
                      value={bookForm.publicationYear}
                      onChange={(e) =>
                        setBookForm({ ...bookForm, publicationYear: Number(e.target.value) })
                      }
                      className="w-full px-2.5 py-2 text-sm tabular-nums border border-slate-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Qty</label>
                    <input
                      type="number"
                      min={1}
                      max={500}
                      value={bookForm.quantity}
                      onChange={(e) =>
                        setBookForm({ ...bookForm, quantity: Number(e.target.value) })
                      }
                      className="w-full px-2.5 py-2 text-sm tabular-nums border border-slate-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Shelf</label>
                    <input
                      type="text"
                      value={bookForm.shelfLocation}
                      onChange={(e) =>
                        setBookForm({ ...bookForm, shelfLocation: e.target.value })
                      }
                      className="w-full px-2.5 py-2 text-sm font-mono border border-slate-300 rounded-md"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={bookForm.description}
                  onChange={(e) => setBookForm({ ...bookForm, description: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>

              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 pt-2 border-t border-slate-200">
                <BookCover
                  title={bookForm.title || 'Book Title'}
                  author={bookForm.author || 'Author'}
                  coverImage={bookForm.coverImage}
                  coverTheme={bookForm.coverTheme}
                  size="sm"
                  className="w-12 h-16"
                />
                <div className="flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#ebf2fa] text-[#0b2241] hover:bg-[#d9e5f3] rounded-md cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{uploadingCover ? 'Uploading...' : 'Upload Cover Image'}</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handleCoverUpload}
                        className="hidden"
                      />
                    </label>
                    {bookForm.coverImage && (
                      <button
                        type="button"
                        onClick={() => setBookForm({ ...bookForm, coverImage: '' })}
                        className="text-xs text-red-600 hover:underline cursor-pointer"
                      >
                        Remove image
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs text-slate-500 mr-1">Jacket color:</span>
                    {COVER_THEMES.map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setBookForm({ ...bookForm, coverTheme: t })}
                        className={`px-2 py-0.5 text-[11px] capitalize rounded cursor-pointer ${
                          bookForm.coverTheme === t
                            ? 'bg-[#0b2241] text-white'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setBookModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingBook}
                  className="px-5 py-2 text-sm font-semibold text-white bg-[#1565d8] hover:bg-[#0f52b3] disabled:opacity-60 rounded-md cursor-pointer"
                >
                  {savingBook ? 'Saving...' : editingBook ? 'Save Changes' : 'Add Book'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELETE BOOK CONFIRM MODAL */}
      {bookToDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setBookToDelete(null)}
        >
          <div
            className="w-full max-w-md bg-white rounded-xl shadow-2xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="font-display font-bold text-lg text-[#0b2241]">Remove Book?</h2>
            <p className="text-sm text-slate-600">
              Are you sure you want to delete <strong>{bookToDelete.title}</strong> from the
              library catalog?
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setBookToDelete(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteBook}
                className="px-4 py-2 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 rounded-md cursor-pointer"
              >
                Delete Book
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PROCESS RETURN MODAL */}
      {returnTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setReturnTarget(null)}
        >
          <form
            onSubmit={handleProcessReturn}
            className="w-full max-w-md bg-white rounded-xl shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-[#0b2241] text-white flex items-center justify-between">
              <h2 className="font-display font-semibold text-base">Process Book Return</h2>
              <button
                type="button"
                onClick={() => setReturnTarget(null)}
                className="p-1 text-white/80 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div className="text-sm space-y-1 pb-3 border-b border-slate-200">
                <p className="font-bold text-[#0b2241]">{returnTarget.bookTitle}</p>
                <p className="text-slate-600">Borrower: {returnTarget.borrowerName}</p>
                {returnTarget.estimatedFine && returnTarget.estimatedFine > 0 ? (
                  <p className="text-red-700 font-semibold tabular-nums">
                    Overdue by {returnTarget.daysOverdue} days · Late fee: $
                    {returnTarget.estimatedFine.toFixed(2)}
                  </p>
                ) : (
                  <p className="text-emerald-700 font-medium">Returned on time ($0.00 fee)</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Book Condition
                </label>
                <select
                  value={returnCondition}
                  onChange={(e) =>
                    setReturnCondition(e.target.value as 'good' | 'fair' | 'damaged')
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                >
                  <option value="good">Good — Ready for shelf</option>
                  <option value="fair">Fair — Minor wear</option>
                  <option value="damaged">Damaged — Requires repair</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Notes</label>
                <input
                  type="text"
                  value={returnNotes}
                  onChange={(e) => setReturnNotes(e.target.value)}
                  placeholder="Optional inspection note"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setReturnTarget(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-md cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-md cursor-pointer"
                >
                  Confirm Return
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* ISSUE DIRECT LOAN MODAL */}
      {issueModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setIssueModalOpen(false)}
        >
          <form
            onSubmit={handleIssueDirectLoan}
            className="w-full max-w-md bg-white rounded-xl shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-[#0b2241] text-white flex items-center justify-between">
              <h2 className="font-display font-semibold text-base">Issue Book to Member</h2>
              <button
                type="button"
                onClick={() => setIssueModalOpen(false)}
                className="p-1 text-white/80 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Select Available Book
                </label>
                <select
                  required
                  value={issueBookId}
                  onChange={(e) => setIssueBookId(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                >
                  {books
                    .filter((b) => b.availableCopies > 0)
                    .map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.title} ({b.availableCopies} avail.)
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Select Member
                </label>
                <select
                  required
                  value={issueUserId}
                  onChange={(e) => setIssueUserId(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                >
                  {members
                    .filter((m) => m.role === 'student' && m.status === 'active')
                    .map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.fullName} ({m.memberCode})
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Notes</label>
                <input
                  type="text"
                  value={issueNotes}
                  onChange={(e) => setIssueNotes(e.target.value)}
                  placeholder="Optional loan note"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIssueModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-md cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-sm font-semibold text-white bg-[#1565d8] hover:bg-[#0f52b3] rounded-md cursor-pointer"
                >
                  Issue Book (14 Days)
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* ADD MEMBER MODAL (ADMIN) */}
      {memberModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setMemberModalOpen(false)}
        >
          <form
            onSubmit={handleCreateMember}
            className="w-full max-w-lg bg-white rounded-xl shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-[#0b2241] text-white flex items-center justify-between">
              <h2 className="font-display font-semibold text-base">Create Member Account</h2>
              <button
                type="button"
                onClick={() => setMemberModalOpen(false)}
                className="p-1 text-white/80 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={memberForm.fullName}
                    onChange={(e) => setMemberForm({ ...memberForm, fullName: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Role</label>
                  <select
                    value={memberForm.role}
                    onChange={(e) =>
                      setMemberForm({
                        ...memberForm,
                        role: e.target.value as Exclude<UserRole, 'admin'>,
                      })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                  >
                    <option value="student">Student</option>
                    <option value="librarian">Librarian</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    required
                    value={memberForm.email}
                    onChange={(e) => setMemberForm({ ...memberForm, email: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Username
                  </label>
                  <input
                    type="text"
                    required
                    value={memberForm.username}
                    onChange={(e) => setMemberForm({ ...memberForm, username: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Department
                  </label>
                  <input
                    type="text"
                    value={memberForm.department}
                    onChange={(e) => setMemberForm({ ...memberForm, department: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Password (min 8 chars)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={memberForm.password}
                    onChange={(e) => setMemberForm({ ...memberForm, password: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setMemberModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-md cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingMember}
                  className="px-5 py-2 text-sm font-semibold text-white bg-[#1565d8] hover:bg-[#0f52b3] disabled:opacity-60 rounded-md cursor-pointer"
                >
                  {savingMember ? 'Creating...' : 'Create Account'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </DashboardShell>
  );
}
