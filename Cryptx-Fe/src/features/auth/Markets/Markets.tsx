import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { Search, X, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { apiFetch } from '../../../utils/api';
import './Markets.css';

interface CryptoCoin {
  id: string;
  symbol: string;
  name: string;
  image: string;
  current_price: number;
  market_cap: number;
  market_cap_rank: number;
  price_change_percentage_24h: number;
}

type FilterType = 'all' | 'gainers' | 'losers' | 'volume';

const Markets: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useOutletContext<{ user: any }>();
  const [cryptoData, setCryptoData] = useState<CryptoCoin[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<FilterType>('all');
  const [page, setPage] = useState(1);
  const perPage = 20;

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedQuery(searchQuery);
      setPage(1);
    }, 300);

    return () => clearTimeout(handler);
  }, [searchQuery]);

  useEffect(() => {
    const fetchAllCrypto = async () => {
      setLoading(true);
      try {
        const queryParam = debouncedQuery
          ? `&query=${encodeURIComponent(debouncedQuery)}`
          : '';
        const fetchPerPage = activeFilter === 'all' ? perPage : 250;
        const fetchPage = activeFilter === 'all' ? page : 1;
        const response = await apiFetch(
          `${import.meta.env.VITE_BACKEND_URL}/home/crypto/all-crypto?page=${fetchPage}&perPage=${fetchPerPage}${queryParam}`
        );
        if (response.ok) {
          const data = await response.json();
          setCryptoData(Array.isArray(data) ? data : []);
        }
      } catch (error) {
        // Error fetching all crypto data silently
      } finally {
        setLoading(false);
      }
    };

    fetchAllCrypto();
  }, [page, debouncedQuery, activeFilter]);

  const filteredData = useMemo(() => {
    let list = [...cryptoData];
    if (activeFilter === 'gainers') {
      list = list
        .filter((c) => (c.price_change_percentage_24h ?? 0) > 0)
        .sort((a, b) => (b.price_change_percentage_24h ?? 0) - (a.price_change_percentage_24h ?? 0));
    } else if (activeFilter === 'losers') {
      list = list
        .filter((c) => (c.price_change_percentage_24h ?? 0) < 0)
        .sort((a, b) => (a.price_change_percentage_24h ?? 0) - (b.price_change_percentage_24h ?? 0));
    } else if (activeFilter === 'volume') {
      list = list.sort((a, b) => (b.market_cap ?? 0) - (a.market_cap ?? 0));
    }
    return list;
  }, [cryptoData, activeFilter]);

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: value >= 100 ? 2 : 4,
    }).format(value);
  };

  const formatVolumeOrCap = (value: number) => {
    if (!value) return '—';
    if (value >= 1.0e12) return `₹${(value / 1.0e12).toFixed(2)}T`;
    if (value >= 1.0e9) return `₹${(value / 1.0e9).toFixed(2)}B`;
    if (value >= 1.0e6) return `₹${(value / 1.0e6).toFixed(2)}M`;
    return `₹${value.toLocaleString('en-IN')}`;
  };

  const handleTrade = (coin: CryptoCoin) => {
    navigate(`/coin/${coin.id}?symbol=${coin.symbol.toLowerCase()}usdt`);
  };

  return (
    <div className="moneta-markets">
      <header className="moneta-page-header">
        <div>
          <h1 className="moneta-title">Explore cryptocurrencies</h1>
          <p className="moneta-subtitle">
            Find digital assets and explore their market performance.
          </p>
        </div>
      </header>

      {/* Search & Filters */}
      <div className="markets-controls">
        <div className="search-field-wrap">
          <Search size={17} className="search-field-icon" />
          <input
            type="text"
            className="search-field-input"
            placeholder="Search by coin name or symbol..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          {searchQuery && (
            <button
              type="button"
              className="search-clear-btn"
              aria-label="Clear search"
              onClick={() => setSearchQuery('')}
            >
              <X size={15} />
            </button>
          )}
        </div>

        <div className="filter-pills" role="group" aria-label="Filter cryptocurrencies">
          {(
            [
              { id: 'all', label: 'All coins' },
              { id: 'gainers', label: 'Gainers' },
              { id: 'losers', label: 'Losers' },
              { id: 'volume', label: 'Highest volume' },
            ] as { id: FilterType; label: string }[]
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              className={`filter-pill ${activeFilter === f.id ? 'active' : ''}`}
              onClick={() => {
                setActiveFilter(f.id);
                setPage(1);
              }}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Results Table */}
      <div className="moneta-table-wrap">
        <table className="moneta-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Coin</th>
              <th>Symbol</th>
              <th>Price</th>
              <th>24h Change</th>
              <th>24h Volume</th>
              <th style={{ textAlign: 'right' }}>Action</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: 8 }).map((_, i) => (
                <tr key={i}>
                  <td><div className="skeleton" style={{ height: 16, width: 24 }} /></td>
                  <td><div className="skeleton" style={{ height: 22, width: 120 }} /></td>
                  <td><div className="skeleton" style={{ height: 16, width: 48 }} /></td>
                  <td><div className="skeleton" style={{ height: 18, width: 92 }} /></td>
                  <td><div className="skeleton" style={{ height: 22, width: 68 }} /></td>
                  <td><div className="skeleton" style={{ height: 18, width: 84 }} /></td>
                  <td><div className="skeleton" style={{ height: 30, width: 68, marginLeft: 'auto' }} /></td>
                </tr>
              ))
            ) : filteredData.length === 0 ? (
              <tr>
                <td colSpan={7} className="empty-table-cell">
                  No cryptocurrencies found. Try another search.
                </td>
              </tr>
            ) : (
              filteredData.map((coin) => {
                const change = coin.price_change_percentage_24h ?? 0;
                const isUp = change >= 0;
                return (
                  <tr
                    key={coin.id}
                    className="clickable-row"
                    onClick={() => handleTrade(coin)}
                  >
                    <td className="tabular-nums muted-cell">{coin.market_cap_rank}</td>
                    <td>
                      <div className="coin-cell">
                        {coin.image ? (
                          <img
                            src={coin.image}
                            alt={coin.name}
                            className="coin-logo"
                            onError={(e) => {
                              (e.currentTarget as HTMLImageElement).style.display = 'none';
                              const fallback = e.currentTarget.nextElementSibling as HTMLElement | null;
                              if (fallback) fallback.style.display = 'flex';
                            }}
                          />
                        ) : null}
                        <span
                          className="coin-logo-fallback"
                          style={{ display: coin.image ? 'none' : 'flex' }}
                        >
                          {coin.symbol.slice(0, 3).toUpperCase()}
                        </span>
                        <span className="coin-name-text">{coin.name}</span>
                      </div>
                    </td>
                    <td className="muted-cell">{coin.symbol.toUpperCase()}</td>
                    <td className="tabular-nums strong-cell">
                      {formatCurrency(coin.current_price)}
                    </td>
                    <td>
                      <span className={`change-pill ${isUp ? 'positive' : 'negative'}`}>
                        {isUp ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}
                        {isUp ? '+' : ''}
                        {change.toFixed(2)}%
                      </span>
                    </td>
                    <td className="tabular-nums muted-cell">
                      {formatVolumeOrCap(coin.market_cap)}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <button
                        type="button"
                        className="btn-table-trade"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!user) {
                            navigate('/login');
                            return;
                          }
                          handleTrade(coin);
                        }}
                      >
                        Trade
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {!debouncedQuery && activeFilter === 'all' && !loading && (
        <div className="markets-pagination">
          <button
            type="button"
            className="btn-moneta-outline"
            disabled={page === 1}
            onClick={() => {
              setPage((p) => Math.max(1, p - 1));
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          >
            Previous
          </button>
          <span className="page-label tabular-nums">Page {page}</span>
          <button
            type="button"
            className="btn-moneta-outline"
            disabled={cryptoData.length < perPage}
            onClick={() => {
              setPage((p) => p + 1);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
};

export default Markets;
