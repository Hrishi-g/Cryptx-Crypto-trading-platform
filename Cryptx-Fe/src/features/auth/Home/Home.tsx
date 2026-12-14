import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { Bell, ArrowUpRight, ArrowDownRight, TrendingUp, TrendingDown, Activity, User } from 'lucide-react';
import { apiFetch } from '../../../utils/api';
import './Home.css';

interface BinanceTicker {
  symbol: string;
  name: string;
  image: string;
  quoteVolume: number;
  lastPrice: string;
  priceChangePercent: string;
}

const Home: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useOutletContext<{ user: any }>();
  const [cryptoData, setCryptoData] = useState<BinanceTicker[]>([]);
  const [inrRate, setInrRate] = useState<number>(92.5);
  const [loading, setLoading] = useState(true);
  const [showNotice, setShowNotice] = useState(false);

  useEffect(() => {
    const fetchAll = async () => {
      try {
        const [rateRes, topRes] = await Promise.all([
          apiFetch(`${import.meta.env.VITE_BACKEND_URL}/home/crypto/exchange-rate`),
          apiFetch(`${import.meta.env.VITE_BACKEND_URL}/home/crypto/top-crypto`),
        ]);
        if (rateRes.ok) {
          const rate = await rateRes.json();
          setInrRate(rate);
        }
        if (topRes.ok) {
          const data = await topRes.json();
          setCryptoData(Array.isArray(data) ? data : []);
        }
      } catch (err) {
        // Error fetching market data silently
      } finally {
        setLoading(false);
      }
    };

    fetchAll();
  }, []);

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  };

  const todayFormatted = useMemo(() => {
    return new Date().toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  }, []);

  const formatInr = (usdValue: number) => {
    const inr = usdValue * inrRate;
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: inr >= 100 ? 2 : 4,
    }).format(inr);
  };

  const formatCompactInr = (usdVolume: number) => {
    const inr = usdVolume * inrRate;
    if (inr >= 1e12) return `₹${(inr / 1e12).toFixed(2)}T`;
    if (inr >= 1e9) return `₹${(inr / 1e9).toFixed(2)}B`;
    if (inr >= 1e6) return `₹${(inr / 1e6).toFixed(2)}M`;
    return `₹${inr.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
  };

  const marketStats = useMemo(() => {
    if (cryptoData.length === 0) {
      return { totalVolumeUsd: 0, avgChange: 0, gainer: null, loser: null, mostTraded: null };
    }
    const totalVolumeUsd = cryptoData.reduce((acc, c) => acc + (c.quoteVolume || 0), 0);
    const avgChange =
      cryptoData.reduce((acc, c) => acc + parseFloat(c.priceChangePercent || '0'), 0) /
      cryptoData.length;

    const sortedByChange = [...cryptoData].sort(
      (a, b) => parseFloat(b.priceChangePercent) - parseFloat(a.priceChangePercent)
    );
    return {
      totalVolumeUsd,
      avgChange,
      gainer: sortedByChange[0],
      loser: sortedByChange[sortedByChange.length - 1],
      mostTraded: cryptoData[0],
    };
  }, [cryptoData]);

  const openCoin = (coin: BinanceTicker) => {
    const baseSymbol = coin.symbol.replace(/USDT$/, '').toLowerCase();
    navigate(`/coin/${baseSymbol}?symbol=${coin.symbol.toLowerCase()}`);
  };

  const avatarLetter = user?.navAvatar
    ? user.navAvatar.charAt(0).toUpperCase()
    : user?.username
    ? user.username.charAt(0).toUpperCase()
    : 'G';

  return (
    <div className="moneta-home">
      {/* Header */}
      <header className="moneta-page-header">
        <div>
          <h1 className="moneta-title">{getGreeting()}</h1>
          <p className="moneta-subtitle">Here&apos;s what&apos;s happening in the market today.</p>
        </div>

        <div className="home-header-actions">
          <span className="home-date-chip">{todayFormatted}</span>
          <div className="notification-wrap">
            <button
              type="button"
              className="icon-circle-btn"
              aria-label="Market notifications"
              onClick={() => setShowNotice((prev) => !prev)}
            >
              <Bell size={17} />
            </button>
            {showNotice && (
              <div className="notice-popover">
                <strong>Live Market Feed</strong>
                <span>Connected to Binance USDT spot prices &amp; daily INR rate.</span>
              </div>
            )}
          </div>
          <button
            type="button"
            className="header-avatar-btn"
            onClick={() => navigate(user ? '/profile' : '/login')}
            title={user ? 'Account & Wallet' : 'Sign in'}
          >
            {user ? avatarLetter : <User size={16} />}
          </button>
        </div>
      </header>

      {/* Market Overview (3 compact cards) */}
      <section className="overview-grid" aria-label="Market overview">
        <div className="moneta-card overview-card">
          <span className="overview-label">24h Trading Volume (Top 12)</span>
          <div className="overview-value-row">
            <span className="overview-value tabular-nums">
              {loading ? '—' : formatCompactInr(marketStats.totalVolumeUsd)}
            </span>
            {!loading && (
              <span className={`change-pill ${marketStats.avgChange >= 0 ? 'positive' : 'negative'}`}>
                {marketStats.avgChange >= 0 ? '+' : ''}
                {marketStats.avgChange.toFixed(2)}%
              </span>
            )}
          </div>
        </div>

        <div className="moneta-card overview-card">
          <span className="overview-label">Most Active Asset</span>
          <div className="overview-value-row">
            <span className="overview-value tabular-nums">
              {loading || !marketStats.mostTraded ? '—' : marketStats.mostTraded.name}
            </span>
            {!loading && marketStats.mostTraded && (
              <span
                className={`change-pill ${
                  parseFloat(marketStats.mostTraded.priceChangePercent) >= 0 ? 'positive' : 'negative'
                }`}
              >
                {parseFloat(marketStats.mostTraded.priceChangePercent) >= 0 ? '+' : ''}
                {parseFloat(marketStats.mostTraded.priceChangePercent).toFixed(2)}%
              </span>
            )}
          </div>
        </div>

        <div className="moneta-card overview-card">
          <span className="overview-label">USD / INR Reference Rate</span>
          <div className="overview-value-row">
            <span className="overview-value tabular-nums">₹{inrRate.toFixed(2)}</span>
            <span className="overview-badge">Live Spot</span>
          </div>
        </div>
      </section>

      {/* Most Traded 12 Cryptocurrencies */}
      <section className="moneta-section">
        <div className="section-head-row">
          <div>
            <h2 className="section-heading">Most traded</h2>
            <p className="section-sub">Explore the 12 most actively traded digital assets.</p>
          </div>
          <button
            type="button"
            className="btn-moneta-outline"
            onClick={() => navigate('/markets')}
          >
            Explore all markets
          </button>
        </div>

        <div className="moneta-table-wrap">
          <table className="moneta-table">
            <thead>
              <tr>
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
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i}>
                    <td><div className="skeleton" style={{ height: 22, width: 120 }} /></td>
                    <td><div className="skeleton" style={{ height: 18, width: 48 }} /></td>
                    <td><div className="skeleton" style={{ height: 18, width: 90 }} /></td>
                    <td><div className="skeleton" style={{ height: 22, width: 68 }} /></td>
                    <td><div className="skeleton" style={{ height: 18, width: 84 }} /></td>
                    <td><div className="skeleton" style={{ height: 30, width: 68, marginLeft: 'auto' }} /></td>
                  </tr>
                ))
              ) : (
                cryptoData.slice(0, 12).map((coin) => {
                  const baseSymbol = coin.symbol.replace(/USDT$/, '').replace(/USD$/, '');
                  const price = parseFloat(coin.lastPrice);
                  const change = parseFloat(coin.priceChangePercent);
                  const isUp = change >= 0;

                  return (
                    <tr
                      key={coin.symbol}
                      className="clickable-row"
                      onClick={() => openCoin(coin)}
                    >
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
                            {baseSymbol.slice(0, 3)}
                          </span>
                          <span className="coin-name-text">{coin.name}</span>
                        </div>
                      </td>
                      <td className="muted-cell">{baseSymbol}</td>
                      <td className="tabular-nums strong-cell">{formatInr(price)}</td>
                      <td>
                        <span className={`change-pill ${isUp ? 'positive' : 'negative'}`}>
                          {isUp ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}
                          {isUp ? '+' : ''}
                          {change.toFixed(2)}%
                        </span>
                      </td>
                      <td className="tabular-nums muted-cell">
                        {formatCompactInr(coin.quoteVolume)}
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
                            openCoin(coin);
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
      </section>

      {/* Compact Market Activity Section */}
      {!loading && cryptoData.length > 0 && (
        <section className="moneta-section">
          <h2 className="section-heading">Market activity</h2>
          <div className="activity-grid">
            {marketStats.gainer && (
              <div
                className="moneta-card moneta-card-hover activity-card"
                onClick={() => openCoin(marketStats.gainer!)}
              >
                <div className="activity-top">
                  <span className="activity-tag positive">
                    <TrendingUp size={14} /> Top gainer
                  </span>
                  <span className="tabular-nums change-pill positive">
                    +{parseFloat(marketStats.gainer.priceChangePercent).toFixed(2)}%
                  </span>
                </div>
                <div className="activity-bottom">
                  <strong>{marketStats.gainer.name}</strong>
                  <span className="tabular-nums">{formatInr(parseFloat(marketStats.gainer.lastPrice))}</span>
                </div>
              </div>
            )}

            {marketStats.loser && (
              <div
                className="moneta-card moneta-card-hover activity-card"
                onClick={() => openCoin(marketStats.loser!)}
              >
                <div className="activity-top">
                  <span className="activity-tag negative">
                    <TrendingDown size={14} /> Top loser
                  </span>
                  <span className="tabular-nums change-pill negative">
                    {parseFloat(marketStats.loser.priceChangePercent).toFixed(2)}%
                  </span>
                </div>
                <div className="activity-bottom">
                  <strong>{marketStats.loser.name}</strong>
                  <span className="tabular-nums">{formatInr(parseFloat(marketStats.loser.lastPrice))}</span>
                </div>
              </div>
            )}

            {marketStats.mostTraded && (
              <div
                className="moneta-card moneta-card-hover activity-card"
                onClick={() => openCoin(marketStats.mostTraded!)}
              >
                <div className="activity-top">
                  <span className="activity-tag neutral">
                    <Activity size={14} /> Most traded
                  </span>
                  <span className="tabular-nums muted-cell">
                    {formatCompactInr(marketStats.mostTraded.quoteVolume)}
                  </span>
                </div>
                <div className="activity-bottom">
                  <strong>{marketStats.mostTraded.name}</strong>
                  <span className="tabular-nums">{formatInr(parseFloat(marketStats.mostTraded.lastPrice))}</span>
                </div>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
};

export default Home;
