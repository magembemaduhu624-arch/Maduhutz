import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  BookMarked,
  BookOpen,
  Bookmark,
  CheckSquare,
  Clock,
  LayoutDashboard,
  Plus,
  Search,
  ShoppingCart,
  User as UserIcon,
} from 'lucide-react';
import { apiRequest, ApiError } from '../lib/api.ts';
import type {
  Book,
  BorrowingRecord,
  Category,
  DashboardSummary,
  Reservation,
  User,
} from '../types.ts';
import { BookCover } from './BookCover.tsx';
import { BookDetailModal } from './BookDetailModal.tsx';
import { DashboardShell, type NavItem } from './DashboardShell.tsx';

interface StudentDashboardProps {
  user: User;
  onUserUpdated: (user: User) => void;
  onLogout: () => void;
  onToast: (message: string, type?: 'success' | 'error') => void;
}

type StudentTab = 'dashboard' | 'search' | 'borrowed' | 'reservations' | 'profile';

const STATUS_STYLE: Record<string, string> = {
  pending: 'bg-amber-100 text-amber-800',
  borrowed: 'bg-sky-100 text-sky-800',
  overdue: 'bg-red-100 text-red-800',
  returned: 'bg-emerald-100 text-emerald-800',
  rejected: 'bg-slate-200 text-slate-700',
};

function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function StudentDashboard({
  user,
  onUserUpdated,
  onLogout,
  onToast,
}: StudentDashboardProps) {
  const [activeTab, setActiveTab] = useState<StudentTab>('dashboard');
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [books, setBooks] = useState<Book[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [borrowings, setBorrowings] = useState<BorrowingRecord[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyBookId, setBusyBookId] = useState<number | null>(null);

  // Search & filter
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [loanFilter, setLoanFilter] = useState('all');
  const [selectedBook, setSelectedBook] = useState<Book | null>(null);

  // Profile form
  const [profileName, setProfileName] = useState(user.fullName);
  const [profileDept, setProfileDept] = useState(user.department);
  const [profilePhone, setProfilePhone] = useState(user.phone);
  const [profileAddress, setProfileAddress] = useState(user.address);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [sumRes, booksRes, catsRes, loansRes, resvRes] = await Promise.all([
        apiRequest<{ summary: DashboardSummary }>('/api/dashboard/summary'),
        apiRequest<{ books: Book[] }>('/api/books'),
        apiRequest<{ categories: Category[] }>('/api/categories'),
        apiRequest<{ borrowings: BorrowingRecord[] }>('/api/borrowings'),
        apiRequest<{ reservations: Reservation[] }>('/api/reservations'),
      ]);
      setSummary(sumRes.summary);
      setBooks(booksRes.books);
      setCategories(catsRes.categories);
      setBorrowings(loansRes.borrowings);
      setReservations(resvRes.reservations);
    } catch (err) {
      onToast(err instanceof ApiError ? err.message : 'Unable to load library data.', 'error');
    } finally {
      setLoading(false);
    }
  }, [onToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredBooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return books.filter((b) => {
      if (categoryFilter !== 'all' && b.categoryName !== categoryFilter) return false;
      if (!q) return true;
      return (
        b.title.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q) ||
        b.categoryName.toLowerCase().includes(q) ||
        b.isbn.toLowerCase().includes(q)
      );
    });
  }, [books, searchQuery, categoryFilter]);

  const filteredLoans = useMemo(() => {
    if (loanFilter === 'all') return borrowings;
    return borrowings.filter((l) => l.status === loanFilter);
  }, [borrowings, loanFilter]);

  const handleBorrow = async (book: Book) => {
    setBusyBookId(book.id);
    try {
      await apiRequest('/api/borrowings', {
        method: 'POST',
        body: JSON.stringify({ bookId: book.id }),
      });
      onToast(`Borrow request submitted for "${book.title}". Awaiting librarian approval.`);
      setSelectedBook(null);
      await loadData();
    } catch (err) {
      onToast(err instanceof ApiError ? err.message : 'Could not submit borrow request.', 'error');
    } finally {
      setBusyBookId(null);
    }
  };

  const handleReserve = async (book: Book) => {
    setBusyBookId(book.id);
    try {
      await apiRequest('/api/reservations', {
        method: 'POST',
        body: JSON.stringify({ bookId: book.id }),
      });
      onToast(`Reservation placed for "${book.title}". You will be prioritized when returned.`);
      setSelectedBook(null);
      await loadData();
    } catch (err) {
      onToast(err instanceof ApiError ? err.message : 'Could not reserve book.', 'error');
    } finally {
      setBusyBookId(null);
    }
  };

  const handleCancelReservation = async (id: number) => {
    try {
      await apiRequest(`/api/reservations/${id}`, { method: 'DELETE' });
      onToast('Reservation cancelled.');
      await loadData();
    } catch (err) {
      onToast(err instanceof ApiError ? err.message : 'Failed to cancel reservation.', 'error');
    }
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await apiRequest<{ user: User }>('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({
          fullName: profileName,
          department: profileDept,
          phone: profilePhone,
          address: profileAddress,
          currentPassword: currentPassword || undefined,
          newPassword: newPassword || undefined,
        }),
      });
      onUserUpdated(res.user);
      setCurrentPassword('');
      setNewPassword('');
      onToast('Your profile has been updated.');
    } catch (err) {
      onToast(err instanceof ApiError ? err.message : 'Unable to update profile.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const navItems: NavItem[] = [
    { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'search', label: 'Search Books', icon: <Search className="w-4 h-4" /> },
    {
      id: 'borrowed',
      label: 'My Borrowed Books',
      icon: <BookMarked className="w-4 h-4" />,
      badge: summary?.myBorrowedCount || 0,
    },
    { id: 'reservations', label: 'Reservations', icon: <Bookmark className="w-4 h-4" /> },
    { id: 'profile', label: 'My Profile', icon: <UserIcon className="w-4 h-4" /> },
  ];

  return (
    <DashboardShell
      user={user}
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={(id) => setActiveTab(id as StudentTab)}
      onLogout={onLogout}
      onProfileClick={() => setActiveTab('profile')}
    >
      {/* Loading skeleton */}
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
          {/* STUDENT DASHBOARD OVERVIEW — matches Screen 3 */}
          {activeTab === 'dashboard' && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-2xl font-bold text-[#0b2241]">
                  Student Dashboard
                </h1>
              </div>

              {/* 4 KPI Cards Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                <div className="bg-white border border-slate-200 rounded-lg p-5 flex items-center gap-4">
                  <div className="w-12 h-12 rounded-lg bg-[#1565d8] text-white flex items-center justify-center shrink-0">
                    <BookOpen className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-500">Available Books</p>
                    <p className="font-display text-2xl font-bold text-[#0b2241] tabular-nums">
                      {summary?.availableCopies ?? 0}
                    </p>
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-lg p-5 flex items-center gap-4">
                  <div className="w-12 h-12 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
                    <ShoppingCart className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-500">My Borrowed</p>
                    <p className="font-display text-2xl font-bold text-[#0b2241] tabular-nums">
                      {summary?.myBorrowedCount ?? 0}
                    </p>
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-lg p-5 flex items-center gap-4">
                  <div className="w-12 h-12 rounded-lg bg-amber-500 text-white flex items-center justify-center shrink-0">
                    <Clock className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-500">Pending Returns</p>
                    <p className="font-display text-2xl font-bold text-[#0b2241] tabular-nums">
                      {summary?.myPendingReturns ?? 0}
                    </p>
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-lg p-5 flex items-center gap-4">
                  <div className="w-12 h-12 rounded-lg bg-violet-600 text-white flex items-center justify-center shrink-0">
                    <CheckSquare className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-500">Total Loans</p>
                    <p className="font-display text-2xl font-bold text-[#0b2241] tabular-nums">
                      {summary?.myTotalLoans ?? 0}
                    </p>
                  </div>
                </div>
              </div>

              {/* 2-Column Main Split: Recent Books + Quick Actions */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <section className="lg:col-span-8 bg-white border border-slate-200 rounded-lg overflow-hidden">
                  <div className="px-6 py-4 flex items-center justify-between border-b border-slate-200">
                    <h2 className="font-display font-bold text-base text-[#0b2241]">
                      Recent Books
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('search')}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#1565d8] hover:underline cursor-pointer"
                    >
                      <span>View All</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                      <thead className="bg-slate-50 text-xs font-semibold text-slate-600 border-b border-slate-200">
                        <tr>
                          <th className="px-6 py-3">Title</th>
                          <th className="px-4 py-3">Author</th>
                          <th className="px-4 py-3">Category</th>
                          <th className="px-4 py-3 text-right">Available</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {books.slice(0, 5).map((book) => (
                          <tr
                            key={book.id}
                            onClick={() => setSelectedBook(book)}
                            className="hover:bg-slate-50 transition-colors cursor-pointer"
                          >
                            <td className="px-6 py-3">
                              <div className="flex items-center gap-3">
                                <BookCover
                                  title={book.title}
                                  author={book.author}
                                  coverImage={book.coverImage}
                                  coverTheme={book.coverTheme}
                                  size="sm"
                                />
                                <span className="font-semibold text-[#0b2241]">{book.title}</span>
                              </div>
                            </td>
                            <td className="px-4 py-3 text-slate-600">{book.author}</td>
                            <td className="px-4 py-3 text-slate-600">{book.categoryName}</td>
                            <td className="px-4 py-3 text-right tabular-nums font-medium">
                              <span
                                className={
                                  book.availableCopies > 0 ? 'text-emerald-700' : 'text-red-700'
                                }
                              >
                                {book.availableCopies}/{book.quantity}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>

                <aside className="lg:col-span-4 space-y-6">
                  <div className="bg-white border border-slate-200 rounded-lg p-6">
                    <h2 className="font-display font-bold text-base text-[#0b2241] mb-4">
                      Quick Actions
                    </h2>
                    <div className="space-y-3">
                      <button
                        type="button"
                        onClick={() => setActiveTab('search')}
                        className="w-full py-2.5 px-4 bg-[#1565d8] hover:bg-[#0f52b3] text-white text-sm font-semibold rounded-md flex items-center justify-center gap-2 transition-colors cursor-pointer"
                      >
                        <Search className="w-4 h-4" />
                        <span>Search Books</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('search')}
                        className="w-full py-2.5 px-4 bg-[#1565d8] hover:bg-[#0f52b3] text-white text-sm font-semibold rounded-md flex items-center justify-center gap-2 transition-colors cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Borrow Book</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('borrowed')}
                        className="w-full py-2.5 px-4 bg-[#ebf2fa] hover:bg-[#d9e5f3] text-[#0b2241] text-sm font-semibold rounded-md flex items-center justify-center gap-2 transition-colors cursor-pointer"
                      >
                        <BookMarked className="w-4 h-4" />
                        <span>My Borrowed Books</span>
                      </button>
                    </div>
                  </div>

                  {/* Upcoming Due Notice */}
                  <div className="bg-white border border-slate-200 rounded-lg p-6">
                    <h2 className="font-display font-bold text-sm text-[#0b2241] mb-3">
                      My Active Loans
                    </h2>
                    {borrowings.filter((l) => l.status === 'borrowed' || l.status === 'overdue').length ===
                    0 ? (
                      <p className="text-sm text-slate-500">
                        You have no active borrowed books right now.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {borrowings
                          .filter((l) => l.status === 'borrowed' || l.status === 'overdue')
                          .slice(0, 3)
                          .map((loan) => (
                            <div
                              key={loan.id}
                              className="flex items-start justify-between gap-2 pb-2.5 border-b border-slate-100 last:border-0 last:pb-0"
                            >
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-[#0b2241] truncate">
                                  {loan.bookTitle}
                                </p>
                                <p className="text-xs text-slate-500 tabular-nums">
                                  Due {formatDate(loan.dueDate)}
                                </p>
                              </div>
                              <span
                                className={`text-[11px] font-semibold px-2 py-0.5 rounded capitalize shrink-0 ${
                                  STATUS_STYLE[loan.status] || 'bg-slate-100 text-slate-700'
                                }`}
                              >
                                {loan.status}
                              </span>
                            </div>
                          ))}
                      </div>
                    )}
                  </div>
                </aside>
              </div>
            </div>
          )}

          {/* SEARCH BOOKS — matches Screen 4 */}
          {activeTab === 'search' && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-2xl font-bold text-[#0b2241]">Search Books</h1>
              </div>

              <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search by title, author, ISBN or category..."
                      className="w-full pl-10 pr-4 py-2.5 text-sm border border-slate-300 rounded-md outline-none focus:ring-2 focus:ring-[#1565d8]/30 focus:border-[#1565d8]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setSearchQuery((v) => v.trim())}
                    className="px-6 py-2.5 bg-[#1565d8] hover:bg-[#0f52b3] text-white text-sm font-semibold rounded-md transition-colors cursor-pointer shrink-0"
                  >
                    Search
                  </button>
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  <button
                    type="button"
                    onClick={() => setCategoryFilter('all')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      categoryFilter === 'all'
                        ? 'bg-[#0b2241] text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    All
                  </button>
                  {categories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategoryFilter(cat.name)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        categoryFilter === cat.name
                          ? 'bg-[#0b2241] text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {cat.name}
                    </button>
                  ))}
                </div>
              </div>

              {filteredBooks.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-lg py-16 text-center">
                  <BookOpen className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                  <p className="font-display font-semibold text-slate-800">No books match your search</p>
                  <p className="text-sm text-slate-500 mt-1">Clear the search term or choose another category.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                  {filteredBooks.map((book) => {
                    const isAvailable = book.availableCopies > 0;
                    const alreadyActive = borrowings.some(
                      (l) =>
                        l.bookId === book.id &&
                        (l.status === 'pending' || l.status === 'borrowed' || l.status === 'overdue')
                    );

                    return (
                      <article
                        key={book.id}
                        className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col items-center text-center"
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedBook(book)}
                          className="mb-4 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1565d8] rounded-md"
                        >
                          <BookCover
                            title={book.title}
                            author={book.author}
                            category={book.categoryName}
                            coverImage={book.coverImage}
                            coverTheme={book.coverTheme}
                          />
                        </button>
                        <h3 className="font-display font-bold text-[#0b2241] text-base line-clamp-1">
                          {book.title}
                        </h3>
                        <p className="text-sm text-slate-600 line-clamp-1">{book.author}</p>
                        <p className="text-xs text-slate-500 mt-1 tabular-nums">
                          {book.categoryName} · {book.availableCopies} of {book.quantity} available
                        </p>

                        <div className="mt-4 w-full flex gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedBook(book)}
                            className="flex-1 py-2 text-xs font-semibold text-[#1565d8] bg-[#ebf2fa] hover:bg-[#d9e5f3] rounded-md transition-colors cursor-pointer"
                          >
                            Details
                          </button>
                          {alreadyActive ? (
                            <span className="flex-1 py-2 text-xs font-semibold text-slate-600 bg-slate-100 rounded-md">
                              Requested
                            </span>
                          ) : isAvailable ? (
                            <button
                              type="button"
                              disabled={busyBookId === book.id}
                              onClick={() => handleBorrow(book)}
                              className="flex-1 py-2 text-xs font-semibold text-white bg-[#1565d8] hover:bg-[#0f52b3] disabled:opacity-60 rounded-md transition-colors cursor-pointer"
                            >
                              {busyBookId === book.id ? '...' : 'Borrow'}
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={busyBookId === book.id}
                              onClick={() => handleReserve(book)}
                              className="flex-1 py-2 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 disabled:opacity-60 rounded-md transition-colors cursor-pointer"
                            >
                              {busyBookId === book.id ? '...' : 'Reserve'}
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* MY BORROWED BOOKS */}
          {activeTab === 'borrowed' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <h1 className="font-display text-2xl font-bold text-[#0b2241]">
                  My Borrowed Books
                </h1>
                <div className="flex items-center gap-1 bg-white border border-slate-200 p-1 rounded-lg overflow-x-auto">
                  {(['all', 'pending', 'borrowed', 'overdue', 'returned'] as const).map((st) => (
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
                  ))}
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                {filteredLoans.length === 0 ? (
                  <div className="py-16 text-center">
                    <BookMarked className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                    <p className="font-display font-semibold text-slate-800">No borrowing records</p>
                    <p className="text-sm text-slate-500 mt-1 mb-4">
                      Browse the catalog to submit your first borrowing request.
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveTab('search')}
                      className="px-4 py-2 text-sm font-semibold text-white bg-[#1565d8] hover:bg-[#0f52b3] rounded-md cursor-pointer"
                    >
                      Search Books
                    </button>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                      <thead className="bg-slate-50 text-xs font-semibold text-slate-600 border-b border-slate-200">
                        <tr>
                          <th className="px-5 py-3">Book Title</th>
                          <th className="px-4 py-3">Request Date</th>
                          <th className="px-4 py-3">Issue Date</th>
                          <th className="px-4 py-3">Due Date</th>
                          <th className="px-4 py-3">Return Date</th>
                          <th className="px-4 py-3">Status</th>
                          <th className="px-4 py-3 text-right">Late Fee</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredLoans.map((loan) => (
                          <tr key={loan.id} className="hover:bg-slate-50">
                            <td className="px-5 py-3.5">
                              <p className="font-semibold text-[#0b2241]">{loan.bookTitle}</p>
                              <p className="text-xs text-slate-500">{loan.bookAuthor}</p>
                            </td>
                            <td className="px-4 py-3.5 text-slate-600 tabular-nums whitespace-nowrap">
                              {formatDate(loan.requestDate)}
                            </td>
                            <td className="px-4 py-3.5 text-slate-600 tabular-nums whitespace-nowrap">
                              {formatDate(loan.issueDate)}
                            </td>
                            <td className="px-4 py-3.5 text-slate-600 tabular-nums whitespace-nowrap">
                              {formatDate(loan.dueDate)}
                            </td>
                            <td className="px-4 py-3.5 text-slate-600 tabular-nums whitespace-nowrap">
                              {formatDate(loan.returnDate)}
                            </td>
                            <td className="px-4 py-3.5">
                              <span
                                className={`inline-block px-2.5 py-0.5 text-xs font-semibold rounded capitalize ${
                                  STATUS_STYLE[loan.status] || 'bg-slate-100 text-slate-700'
                                }`}
                              >
                                {loan.status}
                              </span>
                            </td>
                            <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums">
                              {loan.estimatedFine && loan.estimatedFine > 0 ? (
                                <span className="text-red-700 font-semibold">
                                  ${loan.estimatedFine.toFixed(2)}
                                </span>
                              ) : (
                                <span className="text-slate-400">$0.00</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* RESERVATIONS */}
          {activeTab === 'reservations' && (
            <div className="space-y-6">
              <h1 className="font-display text-2xl font-bold text-[#0b2241]">My Reservations</h1>
              <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                {reservations.length === 0 ? (
                  <div className="py-16 text-center">
                    <Bookmark className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                    <p className="font-display font-semibold text-slate-800">No reservations yet</p>
                    <p className="text-sm text-slate-500 mt-1">
                      When a book has no copies available, you can reserve a spot in the queue.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                      <thead className="bg-slate-50 text-xs font-semibold text-slate-600 border-b border-slate-200">
                        <tr>
                          <th className="px-5 py-3">Book</th>
                          <th className="px-4 py-3">Reserved Date</th>
                          <th className="px-4 py-3">Current Stock</th>
                          <th className="px-4 py-3">Status</th>
                          <th className="px-4 py-3 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {reservations.map((resv) => (
                          <tr key={resv.id} className="hover:bg-slate-50">
                            <td className="px-5 py-3.5">
                              <p className="font-semibold text-[#0b2241]">{resv.bookTitle}</p>
                              <p className="text-xs text-slate-500">{resv.bookAuthor}</p>
                            </td>
                            <td className="px-4 py-3.5 text-slate-600 tabular-nums">
                              {formatDate(resv.reservedAt)}
                            </td>
                            <td className="px-4 py-3.5 tabular-nums text-slate-700">
                              {resv.bookAvailableCopies} available
                            </td>
                            <td className="px-4 py-3.5 capitalize font-medium text-xs">
                              <span
                                className={`px-2 py-0.5 rounded ${
                                  resv.status === 'active'
                                    ? 'bg-amber-100 text-amber-800'
                                    : resv.status === 'fulfilled'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                {resv.status}
                              </span>
                            </td>
                            <td className="px-4 py-3.5 text-right">
                              {resv.status === 'active' && (
                                <button
                                  type="button"
                                  onClick={() => handleCancelReservation(resv.id)}
                                  className="text-xs font-semibold text-red-600 hover:underline cursor-pointer"
                                >
                                  Cancel
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* PROFILE */}
          {activeTab === 'profile' && (
            <div className="max-w-2xl space-y-6">
              <h1 className="font-display text-2xl font-bold text-[#0b2241]">My Profile</h1>
              <form
                onSubmit={handleSaveProfile}
                className="bg-white border border-slate-200 rounded-lg p-6 space-y-5"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-4 border-b border-slate-200">
                  <div>
                    <p className="text-xs text-slate-500">Member ID</p>
                    <p className="font-mono text-sm font-semibold text-[#0b2241]">{user.memberCode}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Email Address</p>
                    <p className="text-sm text-slate-800">{user.email}</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                    <input
                      type="text"
                      required
                      value={profileName}
                      onChange={(e) => setProfileName(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:ring-2 focus:ring-[#1565d8]/30 focus:border-[#1565d8]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Department</label>
                    <input
                      type="text"
                      value={profileDept}
                      onChange={(e) => setProfileDept(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:ring-2 focus:ring-[#1565d8]/30 focus:border-[#1565d8]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
                    <input
                      type="tel"
                      value={profilePhone}
                      onChange={(e) => setProfilePhone(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:ring-2 focus:ring-[#1565d8]/30 focus:border-[#1565d8]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Address</label>
                    <input
                      type="text"
                      value={profileAddress}
                      onChange={(e) => setProfileAddress(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:ring-2 focus:ring-[#1565d8]/30 focus:border-[#1565d8]"
                    />
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-200 space-y-3">
                  <p className="text-xs font-semibold text-slate-700">Change Password (Optional)</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <input
                      type="password"
                      placeholder="Current password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:ring-2 focus:ring-[#1565d8]/30 focus:border-[#1565d8]"
                    />
                    <input
                      type="password"
                      placeholder="New password (min 8 chars)"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:ring-2 focus:ring-[#1565d8]/30 focus:border-[#1565d8]"
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="px-6 py-2.5 text-sm font-semibold text-white bg-[#1565d8] hover:bg-[#0f52b3] disabled:opacity-60 rounded-md transition-colors cursor-pointer"
                  >
                    {savingProfile ? 'Saving...' : 'Save Profile'}
                  </button>
                </div>
              </form>
            </div>
          )}
        </>
      )}

      <BookDetailModal
        book={selectedBook}
        role="student"
        onClose={() => setSelectedBook(null)}
        onBorrow={handleBorrow}
        onReserve={handleReserve}
        busy={Boolean(selectedBook && busyBookId === selectedBook.id)}
      />
    </DashboardShell>
  );
}
