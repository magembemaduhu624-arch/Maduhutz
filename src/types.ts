export type UserRole = 'admin' | 'librarian' | 'student';

export type UserStatus = 'active' | 'inactive';

export interface User {
  id: number;
  memberCode: string;
  fullName: string;
  email: string;
  username: string;
  role: UserRole;
  department: string;
  phone: string;
  address: string;
  status: UserStatus;
  hasPassword?: boolean;
  createdAt: string;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string;
  bookCount?: number;
}

export type BookCoverTheme =
  | 'navy'
  | 'teal'
  | 'slate'
  | 'emerald'
  | 'burgundy'
  | 'amber'
  | 'indigo'
  | 'forest';

export interface Book {
  id: number;
  bookCode: string;
  isbn: string;
  title: string;
  author: string;
  categoryId: number;
  categoryName: string;
  publisher: string;
  publicationYear: number;
  quantity: number;
  availableCopies: number;
  shelfLocation: string;
  description: string;
  coverImage: string;
  coverTheme: BookCoverTheme;
  createdAt: string;
  updatedAt: string;
}

export type BorrowingStatus = 'pending' | 'borrowed' | 'returned' | 'rejected' | 'overdue';

export interface BorrowingRecord {
  id: number;
  bookId: number;
  userId: number;
  bookTitle?: string;
  bookAuthor?: string;
  bookIsbn?: string;
  bookCategory?: string;
  bookCoverImage?: string;
  bookCoverTheme?: BookCoverTheme;
  borrowerName?: string;
  borrowerEmail?: string;
  borrowerCode?: string;
  status: BorrowingStatus;
  requestDate: string;
  issueDate: string | null;
  dueDate: string | null;
  returnDate: string | null;
  approvedByName?: string | null;
  notes: string;
  daysOverdue?: number;
  estimatedFine?: number;
}

export interface Reservation {
  id: number;
  bookId: number;
  userId: number;
  bookTitle?: string;
  bookAuthor?: string;
  bookAvailableCopies?: number;
  userName?: string;
  userEmail?: string;
  status: 'active' | 'fulfilled' | 'cancelled';
  reservedAt: string;
  fulfilledAt: string | null;
}

export interface ReturnRecord {
  id: number;
  borrowingRecordId: number;
  bookId: number;
  userId: number;
  bookTitle?: string;
  userName?: string;
  processedByName?: string;
  returnDate: string;
  condition: 'good' | 'fair' | 'damaged';
  fineAmount: number;
  notes: string;
}

export interface ActivityLog {
  id: number;
  type: 'book' | 'member' | 'loan' | 'return' | 'reservation' | 'overdue';
  message: string;
  actorName: string;
  createdAt: string;
}

export interface DashboardSummary {
  totalBooks: number;
  totalCopies: number;
  availableCopies: number;
  totalMembers: number;
  totalStudents: number;
  totalLibrarians: number;
  totalLoans: number;
  activeLoans: number;
  pendingRequests: number;
  returnedBooks: number;
  overdueBooks: number;
  activeReservations: number;
  myBorrowedCount?: number;
  myPendingReturns?: number;
  myTotalLoans?: number;
  myPendingRequests?: number;
  myReservations?: number;
  categoryBreakdown: { name: string; count: number; available: number }[];
  recentActivities: ActivityLog[];
}

export interface AuthState {
  token: string | null;
  user: User | null;
}

export interface AppConfig {
  adminClaimed: boolean;
  adminPasscodeConfigured: boolean;
}
