import React, { useEffect, useMemo, useState } from 'react';
import { useOutletContext, useNavigate } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { apiFetch } from '../../../utils/api';
import './WalletHistory.css';

interface Transaction {
  type: string;
  asset: string;
  createdAt: string;
  quantity: number;
  price: number;
  amount: number;
  balanceAfter: number;
  status: string;
}

type TypeFilter = 'ALL' | 'BUY' | 'SELL' | 'CREDIT' | 'DEBIT';

const WalletHistory: React.FC = () => {
  const { user, isAuth } = useOutletContext<{ user: any; isAuth: boolean }>();
  const navigate = useNavigate();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [currentBalance, setCurrentBalance] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');
  const PAGE_SIZE = 20;

  useEffect(() => {
    if (!isAuth && !user) {
      navigate('/login');
      return;
    }

    if (isAuth && !user) return;

    const fetchInitial = async () => {
      try {
        setLoading(true);
        const [response, profileRes] = await Promise.all([
          apiFetch(`${import.meta.env.VITE_BACKEND_URL}/wallet/history?page=0&size=${PAGE_SIZE}`),
          apiFetch(`${import.meta.env.VITE_BACKEND_URL}/user/profile`),
        ]);

        if (!response.ok || !profileRes.ok) {
          throw new Error('Failed to fetch transaction data');
        }

        const data = await response.json();
        const profileData = await profileRes.json();

        setCurrentBalance(profileData.totalAmount || 0);
        const newTransactions = Array.isArray(data) ? data : data.content || [];
        setTransactions(newTransactions);
        setHasMore(
          data.last !== undefined ? !data.last : newTransactions.length === PAGE_SIZE
        );
      } catch (err: any) {
        setError(err.message || 'An error occurred while fetching history');
      } finally {
        setLoading(false);
      }
    };

    fetchInitial();
  }, [user, isAuth, navigate]);

  const handleLoadMore = async () => {
    const nextPage = page + 1;
    setPage(nextPage);
    try {
      setLoadingMore(true);
      const response = await apiFetch(
        `${import.meta.env.VITE_BACKEND_URL}/wallet/history?page=${nextPage}&size=${PAGE_SIZE}`
      );
      if (!response.ok) throw new Error('Failed to fetch more transactions');
      const data = await response.json();
      const newTransactions = Array.isArray(data) ? data : data.content || [];
      setTransactions((prev) => [...prev, ...newTransactions]);
      setHasMore(
        data.last !== undefined ? !data.last : newTransactions.length === PAGE_SIZE
      );
    } catch {
      // Load more failed silently
    } finally {
      setLoadingMore(false);
    }
  };

  const summary = useMemo(() => {
    let bought = 0;
    let sold = 0;
    for (const tx of transactions) {
      const t = tx.type?.toUpperCase();
      if (t === 'BUY') bought += Number(tx.amount) || 0;
      if (t === 'SELL') sold += Number(tx.amount) || 0;
    }
    return { totalCount: transactions.length, bought, sold };
  }, [transactions]);

  const visibleTransactions = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const filtered = transactions.filter((tx) => {
      const t = tx.type?.toUpperCase();
      if (typeFilter !== 'ALL' && t !== typeFilter) return false;
      if (q) {
        const assetMatch = tx.asset?.toLowerCase().includes(q);
        const typeMatch = t?.toLowerCase().includes(q);
        return assetMatch || typeMatch;
      }
      return true;
    });

    if (sortOrder === 'oldest') {
      return [...filtered].reverse();
    }
    return filtered;
  }, [transactions, typeFilter, searchTerm, sortOrder]);

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 2,
    }).format(value);
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: '2-digit',
      year: 'numeric',
    });
  };

  if (error) {
    return (
      <div className="moneta-card portfolio-error-card">
        <h2>Unable to load transactions</h2>
        <p>{error}</p>
        <button type="button" className="btn-moneta-outline" onClick={() => navigate('/')}>
          Go to Home
        </button>
      </div>
    );
  }

  return (
    <div className="moneta-history">
      <header className="moneta-page-header">
        <div>
          <h1 className="moneta-title">Transaction History</h1>
          <p className="moneta-subtitle">Review your previous trading and wallet activity.</p>
        </div>
        <button
          type="button"
          className="btn-moneta-outline"
          onClick={() => navigate('/profile', { state: { showWallet: true } })}
        >
          Manage Wallet
        </button>
      </header>

      {/* Summary Row */}
      <section className="history-summary-grid">
        <div className="moneta-card summary-stat-card">
          <span className="overview-label">Cash Balance</span>
          <span className="overview-value tabular-nums">{formatCurrency(currentBalance)}</span>
        </div>
        <div className="moneta-card summary-stat-card">
          <span className="overview-label">Loaded Transactions</span>
          <span className="overview-value tabular-nums">{summary.totalCount}</span>
        </div>
        <div className="moneta-card summary-stat-card">
          <span className="overview-label">Total Bought</span>
          <span className="overview-value tabular-nums">{formatCurrency(summary.bought)}</span>
        </div>
        <div className="moneta-card summary-stat-card">
          <span className="overview-label">Total Sold</span>
          <span className="overview-value tabular-nums">{formatCurrency(summary.sold)}</span>
        </div>
      </section>

      {/* Filters */}
      <div className="history-controls">
        <div className="filter-pills">
          {(['ALL', 'BUY', 'SELL', 'CREDIT', 'DEBIT'] as TypeFilter[]).map((type) => (
            <button
              key={type}
              type="button"
              className={`filter-pill ${typeFilter === type ? 'active' : ''}`}
              onClick={() => setTypeFilter(type)}
            >
              {type === 'ALL'
                ? 'All'
                : type === 'CREDIT'
                ? 'Deposit'
                : type === 'DEBIT'
                ? 'Withdraw'
                : type.charAt(0) + type.slice(1).toLowerCase()}
            </button>
          ))}
        </div>

        <div className="history-right-controls">
          <div className="search-field-wrap" style={{ minWidth: 200 }}>
            <Search size={16} className="search-field-icon" />
            <input
              type="text"
              className="search-field-input"
              placeholder="Filter by coin..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            {searchTerm && (
              <button
                type="button"
                className="search-clear-btn"
                onClick={() => setSearchTerm('')}
                aria-label="Clear filter"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <select
            className="moneta-select"
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value as 'newest' | 'oldest')}
            aria-label="Sort transactions"
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="moneta-table-wrap">
        <table className="moneta-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Asset</th>
              <th>Type</th>
              <th>Quantity</th>
              <th>Price</th>
              <th>Total</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: 6 }).map((_, i) => (
                <tr key={i}>
                  <td><div className="skeleton" style={{ height: 16, width: 90 }} /></td>
                  <td><div className="skeleton" style={{ height: 16, width: 80 }} /></td>
                  <td><div className="skeleton" style={{ height: 22, width: 58 }} /></td>
                  <td><div className="skeleton" style={{ height: 16, width: 70 }} /></td>
                  <td><div className="skeleton" style={{ height: 16, width: 76 }} /></td>
                  <td><div className="skeleton" style={{ height: 16, width: 80 }} /></td>
                  <td><div className="skeleton" style={{ height: 22, width: 74 }} /></td>
                </tr>
              ))
            ) : visibleTransactions.length === 0 ? (
              <tr>
                <td colSpan={7} className="empty-table-cell">
                  No transactions found matching your filters.
                </td>
              </tr>
            ) : (
              visibleTransactions.map((tx, idx) => {
                const type = tx.type?.toUpperCase() || '';
                const status = tx.status?.toUpperCase() || 'SUCCESS';
                const isBuyOrCredit = type === 'BUY' || type === 'CREDIT';
                const label =
                  type === 'CREDIT'
                    ? 'Deposit'
                    : type === 'DEBIT'
                    ? 'Withdraw'
                    : type === 'BUY'
                    ? 'Buy'
                    : 'Sell';

                return (
                  <tr key={idx}>
                    <td className="muted-cell tabular-nums">{formatDate(tx.createdAt)}</td>
                    <td className="strong-cell">{tx.asset || 'INR Wallet'}</td>
                    <td>
                      <span className={`change-pill ${isBuyOrCredit ? 'positive' : 'negative'}`}>
                        {label}
                      </span>
                    </td>
                    <td className="tabular-nums">
                      {tx.quantity ? `${tx.quantity} ${tx.asset || ''}` : '—'}
                    </td>
                    <td className="tabular-nums muted-cell">
                      {tx.price ? formatCurrency(tx.price) : '—'}
                    </td>
                    <td className="tabular-nums strong-cell">{formatCurrency(tx.amount)}</td>
                    <td>
                      <span
                        className={`status-badge ${
                          status === 'SUCCESS'
                            ? 'completed'
                            : status === 'FAILED'
                            ? 'failed'
                            : 'pending'
                        }`}
                      >
                        {status === 'SUCCESS' ? 'Completed' : status.charAt(0) + status.slice(1).toLowerCase()}
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {hasMore && !loading && (
        <div className="markets-pagination">
          <button
            type="button"
            className="btn-moneta-outline"
            disabled={loadingMore}
            onClick={handleLoadMore}
          >
            {loadingMore ? 'Loading...' : 'Load More'}
          </button>
        </div>
      )}
    </div>
  );
};

export default WalletHistory;
