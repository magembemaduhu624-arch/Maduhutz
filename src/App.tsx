import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';
import { apiRequest, setAuthToken } from './lib/api.ts';
import type { AppConfig, Book, Category, User } from './types.ts';
import { HomePage } from './components/HomePage.tsx';
import { AuthPage } from './components/AuthPage.tsx';
import { BookDetailModal } from './components/BookDetailModal.tsx';
import { StudentDashboard } from './components/StudentDashboard.tsx';
import { StaffDashboard } from './components/StaffDashboard.tsx';

type ViewMode = 'home' | 'login' | 'register';

interface ToastState {
  id: number;
  message: string;
  type: 'success' | 'error';
}

export default function App() {
  const [view, setView] = useState<ViewMode>('home');
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [appConfig, setAppConfig] = useState<AppConfig>({
    adminClaimed: true,
    adminPasscodeConfigured: false,
  });
  const [publicBooks, setPublicBooks] = useState<Book[]>([]);
  const [publicCategories, setPublicCategories] = useState<Category[]>([]);
  const [selectedBook, setSelectedBook] = useState<Book | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    const id = Date.now();
    setToast({ id, message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 4000);
  }, []);

  const loadPublicCatalog = useCallback(async () => {
    try {
      const [cfgRes, booksRes, catsRes] = await Promise.all([
        apiRequest<AppConfig>('/api/config'),
        apiRequest<{ books: Book[] }>('/api/books'),
        apiRequest<{ categories: Category[] }>('/api/categories'),
      ]);
      setAppConfig(cfgRes);
      setPublicBooks(booksRes.books);
      setPublicCategories(catsRes.categories);
    } catch {
      // Keep UI responsive on transient load issues
    }
  }, []);

  useEffect(() => {
    loadPublicCatalog();
  }, [loadPublicCatalog]);

  const handleAuthenticated = (token: string, user: User) => {
    setAuthToken(token);
    setCurrentUser(user);
    showToast(`Welcome back, ${user.fullName}.`);
  };

  const handleLogout = () => {
    setAuthToken(null);
    setCurrentUser(null);
    setView('home');
    loadPublicCatalog();
    showToast('You have been signed out.');
  };

  return (
    <>
      {!currentUser && view === 'home' && (
        <HomePage
          books={publicBooks}
          categories={publicCategories}
          onNavigateAuth={(mode) => setView(mode)}
          onSelectBook={(book) => setSelectedBook(book)}
        />
      )}

      {!currentUser && (view === 'login' || view === 'register') && (
        <AuthPage
          initialMode={view}
          appConfig={appConfig}
          onAuthenticated={handleAuthenticated}
          onConfigUpdated={setAppConfig}
          onBackHome={() => setView('home')}
        />
      )}

      {currentUser && currentUser.role === 'student' && (
        <StudentDashboard
          user={currentUser}
          onUserUpdated={setCurrentUser}
          onLogout={handleLogout}
          onToast={showToast}
        />
      )}

      {currentUser && (currentUser.role === 'admin' || currentUser.role === 'librarian') && (
        <StaffDashboard
          user={currentUser}
          onLogout={handleLogout}
          onToast={showToast}
        />
      )}

      {/* Public catalog detail modal */}
      {!currentUser && (
        <BookDetailModal
          book={selectedBook}
          role={null}
          onClose={() => setSelectedBook(null)}
          onLoginPrompt={() => setView('login')}
        />
      )}

      {/* Toast Notifications */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-[60] max-w-sm flex items-start gap-2.5 px-4 py-3 rounded-lg shadow-lg border text-sm font-medium ${
            toast.type === 'error'
              ? 'bg-red-50 text-red-900 border-red-200'
              : 'bg-[#0b2241] text-white border-[#19427a]'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertCircle className="w-4 h-4 text-red-600 mt-0.5 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-sky-300 mt-0.5 shrink-0" />
          )}
          <span className="flex-1">{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="opacity-75 hover:opacity-100 cursor-pointer"
            aria-label="Dismiss notification"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </>
  );
}
