import React, { useEffect, useMemo } from 'react';
import { useOutletContext, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Wallet, History } from 'lucide-react';
import { apiFetch } from '../../../utils/api';
import CryptoIcon from '../../../components/CryptoIcon/CryptoIcon';
import './Portfolio.css';

interface PortfolioItem {
  asset: string;
  quantity: number;
  avgBuyPrice: number;
}

const Portfolio: React.FC = () => {
  const { user, isAuth } = useOutletContext<{ user: any; isAuth: boolean }>();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isAuth && !user) {
      navigate('/login');
    }
  }, [isAuth, user, navigate]);

  const { data: portfolioData, isLoading: loading, error: queryError } = useQuery({
    queryKey: ['portfolio', user?.id],
    queryFn: async () => {
      const response = await apiFetch(`${import.meta.env.VITE_BACKEND_URL}/portfolio/get`);
      if (!response.ok) {
        throw new Error('Failed to fetch portfolio data');
      }
      return response.json();
    },
    enabled: !!user && isAuth,
  });

  const { data: marketList } = useQuery({
    queryKey: ['marketPricesForPortfolio'],
    queryFn: async () => {
      const res = await apiFetch(
        `${import.meta.env.VITE_BACKEND_URL}/home/crypto/all-crypto?page=1&perPage=250`
      );
      if (!res.ok) return [];
      return res.json();
    },
    staleTime: 1000 * 60 * 2,
    enabled: !!user && isAuth,
  });

  const livePriceMap = useMemo(() => {
    const map: Record<string, number> = {};
    if (Array.isArray(marketList)) {
      for (const coin of marketList) {
        if (coin.symbol) {
          map[coin.symbol.toUpperCase()] = coin.current_price;
        }
      }
    }
    return map;
  }, [marketList]);

  const items: PortfolioItem[] = useMemo(() => {
    if (Array.isArray(portfolioData)) return portfolioData;
    return portfolioData ? [portfolioData] : [];
  }, [portfolioData]);

  const summary = useMemo(() => {
    let invested = 0;
    let currentValue = 0;
    for (const item of items) {
      const qty = Number(item.quantity) || 0;
      const avg = Number(item.avgBuyPrice) || 0;
      const live = livePriceMap[item.asset?.toUpperCase()] ?? avg;
      invested += qty * avg;
      currentValue += qty * live;
    }
    const pnl = currentValue - invested;
    const pnlPct = invested > 0 ? (pnl / invested) * 100 : 0;
    return { invested, currentValue, pnl, pnlPct };
  }, [items, livePriceMap]);

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 2,
    }).format(value);
  };

  if (queryError) {
    return (
      <div className="moneta-card portfolio-error-card">
        <h2>Unable to load portfolio</h2>
        <p>{queryError.message}</p>
        <button type="button" className="btn-moneta-outline" onClick={() => navigate('/')}>
          Go to Home
        </button>
      </div>
    );
  }

  const cashBalance = Number(user?.totalAmount || user?.wallet?.balance || 0);
  const isPnlUp = summary.pnl >= 0;

  return (
    <div className="moneta-portfolio">
      <header className="moneta-page-header">
        <div>
          <h1 className="moneta-title">My Portfolio</h1>
          <p className="moneta-subtitle">Track your holdings and investment performance.</p>
        </div>
        <div className="portfolio-header-actions">
          <button
            type="button"
            className="btn-moneta-outline"
            onClick={() => navigate('/profile', { state: { showWallet: true } })}
          >
            <Wallet size={16} /> Manage Wallet
          </button>
          <button
            type="button"
            className="btn-moneta-outline"
            onClick={() => navigate('/wallet/history')}
          >
            <History size={16} /> Transaction History
          </button>
        </div>
      </header>

      {/* Portfolio Summary Cards */}
      <section className="portfolio-summary-grid">
        <div
          className="moneta-card moneta-card-hover summary-stat-card clickable"
          onClick={() => navigate('/profile', { state: { showWallet: true } })}
        >
          <span className="overview-label">Available Cash Balance</span>
          <span className="overview-value tabular-nums">{formatCurrency(cashBalance)}</span>
        </div>

        <div className="moneta-card summary-stat-card">
          <span className="overview-label">Total Investment</span>
          <span className="overview-value tabular-nums">
            {loading ? '—' : formatCurrency(summary.invested)}
          </span>
        </div>

        <div className="moneta-card summary-stat-card">
          <span className="overview-label">Holdings Value &amp; P/L</span>
          <div className="overview-value-row">
            <span className="overview-value tabular-nums">
              {loading ? '—' : formatCurrency(summary.currentValue)}
            </span>
            {!loading && summary.invested > 0 && (
              <span className={`change-pill ${isPnlUp ? 'positive' : 'negative'}`}>
                {isPnlUp ? '+' : ''}
                {summary.pnlPct.toFixed(2)}%
              </span>
            )}
          </div>
        </div>
      </section>

      {/* My Assets Table */}
      <section className="moneta-section">
        <h2 className="section-heading">My Assets</h2>

        {loading ? (
          <div className="moneta-table-wrap">
            <table className="moneta-table">
              <tbody>
                {Array.from({ length: 4 }).map((_, i) => (
                  <tr key={i}>
                    <td><div className="skeleton" style={{ height: 22, width: 110 }} /></td>
                    <td><div className="skeleton" style={{ height: 18, width: 90 }} /></td>
                    <td><div className="skeleton" style={{ height: 18, width: 90 }} /></td>
                    <td><div className="skeleton" style={{ height: 18, width: 90 }} /></td>
                    <td><div className="skeleton" style={{ height: 22, width: 70 }} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : items.length === 0 ? (
          <div className="moneta-card empty-portfolio-card">
            <Wallet size={36} className="empty-portfolio-icon" />
            <h3>Your portfolio is empty</h3>
            <p>Start trading to build your cryptocurrency portfolio.</p>
            <button
              type="button"
              className="btn-moneta-primary"
              onClick={() => navigate('/markets')}
            >
              Explore Markets
            </button>
          </div>
        ) : (
          <div className="moneta-table-wrap">
            <table className="moneta-table">
              <thead>
                <tr>
                  <th>Asset</th>
                  <th>Holdings</th>
                  <th>Avg Buy Price</th>
                  <th>Current Value</th>
                  <th>Profit / Loss</th>
                  <th style={{ textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item, idx) => {
                  const qty = Number(item.quantity) || 0;
                  const avg = Number(item.avgBuyPrice) || 0;
                  const live = livePriceMap[item.asset?.toUpperCase()] ?? avg;
                  const cost = qty * avg;
                  const value = qty * live;
                  const pnl = value - cost;
                  const pnlPct = cost > 0 ? (pnl / cost) * 100 : 0;
                  const up = pnl >= 0;

                  return (
                    <tr
                      key={idx}
                      className="clickable-row"
                      onClick={() =>
                        navigate(
                          `/coin/${item.asset.toLowerCase()}?symbol=${item.asset.toLowerCase()}usdt`
                        )
                      }
                    >
                      <td>
                        <div className="coin-cell">
                          <CryptoIcon symbol={item.asset || 'Crypto'} />
                          <span className="coin-name-text">{item.asset}</span>
                        </div>
                      </td>
                      <td className="tabular-nums">
                        {qty.toFixed(6).replace(/\.?0+$/, '')} {item.asset}
                      </td>
                      <td className="tabular-nums muted-cell">{formatCurrency(avg)}</td>
                      <td className="tabular-nums strong-cell">{formatCurrency(value)}</td>
                      <td>
                        <span className={`change-pill ${up ? 'positive' : 'negative'}`}>
                          {up ? '+' : ''}
                          {pnlPct.toFixed(2)}%
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <button
                          type="button"
                          className="btn-table-trade"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(
                              `/coin/${item.asset.toLowerCase()}?symbol=${item.asset.toLowerCase()}usdt`
                            );
                          }}
                        >
                          Trade
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};

export default Portfolio;
