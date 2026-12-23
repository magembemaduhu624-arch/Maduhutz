import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  BookMarked,
  Download,
  Mail,
  MapPin,
  Menu,
  Phone,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingCart,
  Users,
  X,
} from 'lucide-react';
import type { Book, Category } from '../types.ts';
import { BookCover } from './BookCover.tsx';

interface HomePageProps {
  books: Book[];
  categories: Category[];
  onNavigateAuth: (mode: 'login' | 'register') => void;
  onSelectBook: (book: Book) => void;
}

const HERO_IMAGE = '/src/assets/images/hero_library_student_1798022050485.jpg';

export function HomePage({ books, categories, onNavigateAuth, onSelectBook }: HomePageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const filteredBooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return books
      .filter((b) => {
        if (selectedCategory !== 'all' && b.categoryName.toLowerCase() !== selectedCategory.toLowerCase()) {
          return false;
        }
        if (!q) return true;
        return (
          b.title.toLowerCase().includes(q) ||
          b.author.toLowerCase().includes(q) ||
          b.categoryName.toLowerCase().includes(q) ||
          b.isbn.toLowerCase().includes(q)
        );
      })
      .slice(0, 8);
  }, [books, searchQuery, selectedCategory]);

  const scrollToSection = (id: string) => {
    setMobileMenuOpen(false);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#f3f6fa] text-[#0f1f38]">
      {/* Top Navigation Bar — 3 zones matching reference screenshot */}
      <header className="sticky top-0 z-40 bg-[#0b2241] text-white border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
          {/* Zone 1: Brand mark */}
          <a
            href="#home"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection('home');
            }}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0"
          >
            <BookOpen className="w-6 h-6 text-white shrink-0" />
            <span className="font-display font-bold text-lg tracking-tight">
              Library Management System
            </span>
          </a>

          {/* Zone 2: Primary nav links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-white/85">
            <button
              type="button"
              onClick={() => scrollToSection('home')}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('about')}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              About
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('books')}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Books
            </button>
            <button
              type="button"
              onClick={() => onNavigateAuth('login')}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Login
            </button>
          </nav>

          {/* Zone 3: Primary CTA */}
          <div className="hidden md:flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigateAuth('register')}
              className="px-4 py-2 text-sm font-semibold bg-[#1565d8] hover:bg-[#1d72eb] text-white rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Register
            </button>
          </div>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="md:hidden p-2 rounded-md text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile Dropdown Nav */}
        {mobileMenuOpen && (
          <div className="md:hidden bg-[#081931] border-t border-white/10 px-4 py-4 space-y-2">
            <button
              type="button"
              onClick={() => scrollToSection('home')}
              className="block w-full text-left px-3 py-2 text-sm text-white/90 hover:bg-white/10 rounded-md"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('about')}
              className="block w-full text-left px-3 py-2 text-sm text-white/90 hover:bg-white/10 rounded-md"
            >
              About
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('books')}
              className="block w-full text-left px-3 py-2 text-sm text-white/90 hover:bg-white/10 rounded-md"
            >
              Books
            </button>
            <div className="pt-2 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onNavigateAuth('login');
                }}
                className="flex-1 px-4 py-2.5 text-sm font-medium border border-white/30 text-white rounded-md"
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onNavigateAuth('register');
                }}
                className="flex-1 px-4 py-2.5 text-sm font-semibold bg-[#1565d8] text-white rounded-md"
              >
                Register
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section id="home" className="relative w-full min-h-[460px] lg:min-h-[540px] flex items-center overflow-hidden bg-[#0b2241]">
        <img
          src={HERO_IMAGE}
          alt="University student reading an open textbook in the library"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-right"
        />
        {/* Measured scrim for crisp WCAG contrast on left headline */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#081931]/95 via-[#0b2241]/80 to-[#0b2241]/15" />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full py-16 lg:py-20">
          <div className="max-w-xl">
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[52px] font-bold text-white leading-[1.12] tracking-tight text-balance">
              Welcome to Library Management System
            </h1>
            <p className="mt-4 text-base sm:text-lg text-sky-100/95 leading-relaxed max-w-lg">
              Search, borrow, and manage academic books effortlessly across students, librarians, and administrators.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onNavigateAuth('register')}
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#1565d8] hover:bg-[#1d72eb] rounded-md shadow-sm transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Get Started</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('about')}
                className="inline-flex items-center px-6 py-3 text-sm font-semibold text-white border border-white/50 hover:bg-white/10 rounded-md transition-colors cursor-pointer whitespace-nowrap"
              >
                Learn More
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 3-Column Feature Strip right beneath Hero */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 grid grid-cols-1 md:grid-cols-3 gap-6 md:divide-x md:divide-slate-200">
          <button
            type="button"
            onClick={() => scrollToSection('books')}
            className="flex items-center gap-4 md:pr-6 text-left group cursor-pointer"
          >
            <div className="w-12 h-12 rounded-lg bg-[#ebf2fa] text-[#1565d8] flex items-center justify-center shrink-0 group-hover:bg-[#1565d8] group-hover:text-white transition-colors">
              <BookOpen className="w-6 h-6" />
            </div>
            <div>
              <h2 className="font-display font-bold text-[#0b2241] text-base">Search Books</h2>
              <p className="text-sm text-slate-600">Find titles, authors, and ISBNs quickly</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateAuth('login')}
            className="flex items-center gap-4 md:px-6 text-left group cursor-pointer"
          >
            <div className="w-12 h-12 rounded-lg bg-[#ebf2fa] text-[#1565d8] flex items-center justify-center shrink-0 group-hover:bg-[#1565d8] group-hover:text-white transition-colors">
              <ShoppingCart className="w-6 h-6" />
            </div>
            <div>
              <h2 className="font-display font-bold text-[#0b2241] text-base">Borrow Books</h2>
              <p className="text-sm text-slate-600">Request loans and track approval status</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateAuth('login')}
            className="flex items-center gap-4 md:pl-6 text-left group cursor-pointer"
          >
            <div className="w-12 h-12 rounded-lg bg-[#ebf2fa] text-[#1565d8] flex items-center justify-center shrink-0 group-hover:bg-[#1565d8] group-hover:text-white transition-colors">
              <RefreshCw className="w-6 h-6" />
            </div>
            <div>
              <h2 className="font-display font-bold text-[#0b2241] text-base">Return Books</h2>
              <p className="text-sm text-slate-600">On-time tracking with overdue notices</p>
            </div>
          </button>
        </div>
      </section>

      {/* Featured Books Catalog */}
      <section id="books" className="py-16 lg:py-20 bg-[#f3f6fa]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0b2241]">
                Featured Library Books
              </h2>
              <p className="text-slate-600 mt-1.5 text-sm sm:text-base">
                Browse current holdings across computer science, engineering, and data systems.
              </p>
            </div>

            <div className="w-full md:w-96 flex items-center bg-white border border-slate-300 rounded-md overflow-hidden focus-within:ring-2 focus-within:ring-[#1565d8]/30 focus-within:border-[#1565d8]">
              <Search className="w-4 h-4 text-slate-400 ml-3 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search title, author, or ISBN..."
                className="w-full px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none"
              />
            </div>
          </div>

          {/* Interactive Category Filter Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-8">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedCategory === 'all'
                  ? 'bg-[#0b2241] text-white'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              All Categories
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.name)}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedCategory === cat.name
                    ? 'bg-[#0b2241] text-white'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>

          {filteredBooks.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-lg py-16 text-center">
              <BookMarked className="w-10 h-10 text-slate-300 mx-auto mb-3" />
              <p className="font-display font-semibold text-slate-800">No matching books found</p>
              <p className="text-sm text-slate-500 mt-1">Try a different keyword or select all categories.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {filteredBooks.map((book) => (
                <article
                  key={book.id}
                  className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col items-center text-center hover:shadow-md transition-shadow"
                >
                  <button
                    type="button"
                    onClick={() => onSelectBook(book)}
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
                  <h3 className="font-display font-bold text-[#0b2241] text-base leading-snug line-clamp-1">
                    {book.title}
                  </h3>
                  <p className="text-sm text-slate-600 mt-0.5 line-clamp-1">{book.author}</p>
                  <p className="text-xs text-slate-500 mt-1.5 tabular-nums">
                    {book.categoryName} · {book.availableCopies} of {book.quantity} available
                  </p>
                  <div className="mt-4 w-full flex gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectBook(book)}
                      className="flex-1 py-2 text-xs font-semibold text-[#1565d8] bg-[#ebf2fa] hover:bg-[#d9e5f3] rounded-md transition-colors cursor-pointer"
                    >
                      Details
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigateAuth('login')}
                      className={`flex-1 py-2 text-xs font-semibold text-white rounded-md transition-colors cursor-pointer ${
                        book.availableCopies > 0
                          ? 'bg-[#1565d8] hover:bg-[#0f52b3]'
                          : 'bg-amber-600 hover:bg-amber-700'
                      }`}
                    >
                      {book.availableCopies > 0 ? 'Borrow' : 'Reserve'}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* About & Library Services */}
      <section id="about" className="py-16 lg:py-20 bg-white border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            <div className="lg:col-span-5">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0b2241] leading-tight">
                Built for Schools, Colleges, and Universities
              </h2>
              <p className="mt-4 text-slate-600 leading-relaxed">
                Our academic library platform connects students, librarians, and administrators in one clear workflow—replacing paper ledgers with accurate stock tracking, structured lending approvals, and instant overdue visibility.
              </p>
              <div className="mt-8 grid grid-cols-3 gap-4 pt-6 border-t border-slate-200">
                <div>
                  <p className="font-display text-2xl font-bold text-[#0b2241] tabular-nums">
                    {books.length}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">Catalog Titles</p>
                </div>
                <div>
                  <p className="font-display text-2xl font-bold text-[#1565d8] tabular-nums">
                    {books.reduce((s, b) => s + b.quantity, 0)}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">Total Copies</p>
                </div>
                <div>
                  <p className="font-display text-2xl font-bold text-emerald-700 tabular-nums">
                    {categories.length}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">Subject Areas</p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div className="p-6 rounded-lg bg-[#f3f6fa] border border-slate-200">
                <Users className="w-6 h-6 text-[#1565d8] mb-3" />
                <h3 className="font-display font-bold text-[#0b2241] text-base">Role-Based Workspaces</h3>
                <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                  Dedicated dashboards for Students, Librarians, and Administrators with clear permissions for borrowing, approvals, and records.
                </p>
              </div>
              <div className="p-6 rounded-lg bg-[#f3f6fa] border border-slate-200">
                <BookMarked className="w-6 h-6 text-[#1565d8] mb-3" />
                <h3 className="font-display font-bold text-[#0b2241] text-base">Real Stock Control</h3>
                <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                  Prevents borrowing when no copies remain and opens a structured reservation queue so students never miss high-demand textbooks.
                </p>
              </div>
              <div className="p-6 rounded-lg bg-[#f3f6fa] border border-slate-200">
                <RefreshCw className="w-6 h-6 text-[#1565d8] mb-3" />
                <h3 className="font-display font-bold text-[#0b2241] text-base">Issue & Return Tracking</h3>
                <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                  Records issue dates, 14-day return deadlines, book condition notes, and late fee summaries automatically.
                </p>
              </div>
              <div className="p-6 rounded-lg bg-[#f3f6fa] border border-slate-200">
                <ShieldCheck className="w-6 h-6 text-[#1565d8] mb-3" />
                <h3 className="font-display font-bold text-[#0b2241] text-base">Protected Records & Reports</h3>
                <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                  Salted password hashing, authenticated role checks, and one-click CSV exports for inventory, loans, and overdue audits.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-[#081931] text-white/85 mt-auto border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-3 gap-8">
          <div>
            <div className="flex items-center gap-2 text-white mb-3">
              <BookOpen className="w-5 h-5" />
              <span className="font-display font-bold text-base">Library Management System</span>
            </div>
            <p className="text-sm text-white/70 leading-relaxed max-w-sm">
              Digital catalog, circulation desk, and academic records workspace for modern campuses.
            </p>
          </div>

          <div className="space-y-2.5 text-sm">
            <h3 className="font-display font-semibold text-white mb-3">Contact Information</h3>
            <p className="flex items-center gap-2 text-white/75">
              <MapPin className="w-4 h-4 text-sky-300 shrink-0" />
              <span>University Library Building, Main Campus</span>
            </p>
            <p className="flex items-center gap-2 text-white/75">
              <Phone className="w-4 h-4 text-sky-300 shrink-0" />
              <span className="tabular-nums">+255 22 241 0500</span>
            </p>
            <p className="flex items-center gap-2 text-white/75">
              <Mail className="w-4 h-4 text-sky-300 shrink-0" />
              <span>support@library.edu</span>
            </p>
          </div>

          <div className="space-y-2.5 text-sm">
            <h3 className="font-display font-semibold text-white mb-3">Resources</h3>
            <div className="flex flex-col items-start gap-2">
              <button
                type="button"
                onClick={() => onNavigateAuth('login')}
                className="text-white/75 hover:text-white transition-colors cursor-pointer"
              >
                Member Login
              </button>
              <button
                type="button"
                onClick={() => onNavigateAuth('register')}
                className="text-white/75 hover:text-white transition-colors cursor-pointer"
              >
                Student Registration
              </button>
              <a
                href="/api/export/mysql-schema"
                className="inline-flex items-center gap-1.5 text-sky-300 hover:text-sky-200 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download MySQL Schema (.sql)</span>
              </a>
            </div>
          </div>
        </div>
        <div className="border-t border-white/10 py-4 text-center text-xs text-white/55">
          © {new Date().getFullYear()} Library Management System. All rights reserved.
        </div>
      </footer>
    </div>
  );
}
