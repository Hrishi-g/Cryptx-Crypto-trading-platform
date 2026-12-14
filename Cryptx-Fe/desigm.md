Crypto Trading Web App — Design.md
1. Project Overview

Build a modern, responsive cryptocurrency trading web application using Vite.

The application should feel like a real financial product: clean, trustworthy, minimal, and easy to navigate.

The design should avoid excessive gradients, glowing effects, unnecessary animations, oversized rounded cards, and typical AI-generated dashboard aesthetics.

Design inspiration: Modern fintech platforms, professional trading terminals, and minimalist banking applications.

Core Requirements
Display the 12 most traded cryptocurrencies on the homepage.
Provide separate pages for Home, Search, Portfolio, and Transaction History.
Include Logout functionality.
Every navigation item should open its own page.
All buttons, search fields, filters, and trading actions should have functional behavior.
Use realistic sample cryptocurrency data.
Build with Vite and a clean, reusable component architecture.
2. Technology Stack
Frontend: React.js
Build Tool: Vite
Styling: CSS Modules or standard CSS
Routing: React Router DOM
Icons: Lucide React
Charts: Recharts
State Management: React Context API or Zustand
Data: CoinGecko API or realistic mock data
Storage: LocalStorage for demo portfolio and transactions
3. Design Direction
Visual Style

The interface should feel understated, elegant, and professional.

Avoid:

Neon green and purple combinations.
Excessive gradients.
Glassmorphism.
Excessive shadows.
Overly rounded components.
Unnecessary decorative illustrations.
Generic AI dashboard layouts.

Prefer:

Neutral backgrounds.
Natural greens.
Warm whites.
Charcoal typography.
Thin borders.
Subtle hover states.
Clear spacing and alignment.
Small, meaningful animations.
Color Palette
Element	Color	Hex
Main background	Warm off-white	#F7F7F3
Card background	White	#FFFFFF
Primary text	Charcoal	#20231F
Secondary text	Muted grey	#777C75
Primary accent	Forest green	#315C46
Positive change	Natural green	#38845B
Negative change	Muted red	#C45B50
Borders	Soft grey	#E8E9E3
Sidebar	Dark olive charcoal	#242B25

Use green sparingly for primary actions, active states, and positive market movements.

Typography

Use:

Primary font: Inter
Alternative: Manrope
Headings: Medium or semibold.
Body: Regular.
Numbers: Tabular numerals for financial values.

Avoid excessively bold headings and oversized typography.

4. Application Layout

The application should have a persistent navigation sidebar on desktop and a compact responsive navigation layout on mobile.

Sidebar Navigation

The sidebar should contain:

Top section

Brand logo: A simple geometric coin symbol.
Brand name: MONETA

Navigation

Home
Search
Portfolio
Transaction History

Bottom section

User profile.
Logout button.
Sidebar Behavior
Clicking Home navigates to /.
Clicking Search navigates to /search.
Clicking Portfolio navigates to /portfolio.
Clicking Transaction History navigates to /transactions.
Clicking Logout logs the user out and redirects to /login.
The currently active navigation item should have a subtle forest-green background or indicator.
Navigation should work without refreshing the application.

Use React Router DOM for navigation.

5. Page 1 — Home Dashboard

Route: /

The homepage is the main dashboard and should provide a quick overview of the cryptocurrency market.

Header

Display:

Greeting: "Good afternoon"
Subtitle: "Here's what's happening in the market today."
Current date.
Small notification icon.
User profile avatar.
Market Overview

Display three compact information cards:

Total Market Cap

Example: $2.48T
Change: +2.34%

24h Trading Volume

Example: $84.6B
Change: +5.21%

Bitcoin Dominance

Example: 54.8%
Change: +0.62%
Most Traded Cryptocurrencies

Section heading: "Most traded"

Subtitle: "Explore the most actively traded digital assets."

Display exactly 12 cryptocurrencies.

Use a clean table layout instead of oversized individual cards.

Coin	Symbol	Price	24h Change	24h Volume
Bitcoin	BTC	$96,420	+2.4%	$28.4B
Ethereum	ETH	$3,420	+1.8%	$14.2B
Solana	SOL	$185.40	+4.6%	$3.8B
XRP	XRP	$2.18	-0.8%	$2.9B
BNB	BNB	$698.20	+1.2%	$1.8B
Dogecoin	DOGE	$0.31	+3.2%	$1.6B
Cardano	ADA	$0.92	-1.1%	$920M
TRON	TRX	$0.28	+0.9%	$850M
Chainlink	LINK	$23.80	+2.7%	$740M
Avalanche	AVAX	$38.50	-0.5%	$620M
Sui	SUI	$3.42	+5.4%	$590M
Litecoin	LTC	$108.60	+1.3%	$430M

These are illustrative sample values. Use live API data when available.

Table Design

Each row should contain:

Coin logo.
Coin name.
Symbol.
Current price.
24-hour percentage change.
24-hour volume.
View details or Trade action.

Interactions:

Clicking a coin opens its details page or trading view.
Clicking Trade opens a trading interface for that coin.
Positive changes appear in muted green.
Negative changes appear in muted red.
Hovering over a row adds a subtle background.
Additional Homepage Section

Add a small "Market activity" section showing:

Top gainer.
Top loser.
Most traded coin.

Keep this section compact and avoid overcrowding the dashboard.

6. Page 2 — Search

Route: /search

Purpose: Allow users to find cryptocurrencies quickly.

Page Layout

Heading: "Explore cryptocurrencies"

Subtitle: "Find digital assets and explore their market performance."

Search Bar

Include:

Search icon.
Placeholder: "Search by coin name or symbol..."
Clear search button.
Filters
All coins
Gainers
Losers
Highest volume
Search Results

Display results in a table matching the homepage design.

Each result should include:

Coin logo.
Coin name.
Symbol.
Current price.
24-hour change.
Market cap.
Trade button.
Functional Behavior
Search should work by coin name and ticker.
Results should update as the user types.
Filters should dynamically update the results.
Clicking a coin opens its detail/trading page.
Clicking Trade opens the trading interface.
Display an empty state when no results match.

Example empty state:

"No cryptocurrencies found. Try another search."

7. Page 3 — Portfolio

Route: /portfolio

Purpose: Give users an overview of their cryptocurrency investments.

Header

Heading: "My Portfolio"

Subtitle: "Track your holdings and investment performance."

Portfolio Summary

Display:

Total Balance

$12,450.80

Total Investment

$10,200.00

Total Profit/Loss

+$2,250.80 (+22.07%)

Portfolio Chart

Show a clean line chart displaying portfolio value over time.

Time filters:

1D
1W
1M
3M
1Y
ALL

The chart should update based on the selected time period.

My Assets

Display a table:

Asset	Holdings	Average Buy Price	Current Value	Profit/Loss
Bitcoin	0.08 BTC	$82,000	$7,713.60	+17.6%
Ethereum	0.75 ETH	$2,800	$2,565	+22.1%
Solana	12 SOL	$140	$2,224.80	+32.4%

These values are sample data.

Portfolio Actions
Buy: Opens buy interface.
Sell: Opens sell interface.
View details: Opens selected asset details.
Functional Behavior
Portfolio values should update when demo trades are completed.
Buying should increase the selected asset holdings.
Selling should decrease holdings.
Transactions should be saved in LocalStorage.
Recalculate average purchase price and profit/loss when holdings change.
8. Page 4 — Transaction History

Route: /transactions

Purpose: Show all previous buying and selling activities.

Header

Heading: "Transaction History"

Subtitle: "Review your previous trading activity."

Summary

Display:

Total transactions.
Total bought.
Total sold.
Filters
All transactions
Buy
Sell

Include:

Date range filter.
Search by coin.
Sort by newest or oldest.
Transaction Table
Date	Asset	Type	Quantity	Price	Total	Status
Dec 05, 2026	Bitcoin	Buy	0.02 BTC	$96,000	$1,920	Completed
Dec 04, 2026	Ethereum	Sell	0.25 ETH	$3,400	$850	Completed
Dec 02, 2026	Solana	Buy	5 SOL	$180	$900	Completed

Use realistic sample data.

Functional Behavior
Every completed buy or sell should appear here.
Transactions should be stored in LocalStorage.
Filters should update results instantly.
Buy transactions should use a subtle green indicator.
Sell transactions should use a muted red indicator.
Display an empty state when there are no transactions.
9. Trading Interface

Route: /trade/:coinId

This page or modal should allow users to perform simulated cryptocurrency trades.

Layout

Display:

Cryptocurrency logo.
Coin name and symbol.
Current price.
24-hour change.
Price chart.
Trade Panel

Include:

Buy / Sell toggle.
Quantity input.
Estimated total.
Available balance.
Confirm transaction button.
Buy Behavior
User selects Buy.
Enters the quantity.
App calculates the estimated total.
User clicks Confirm Buy.
Validate available demo cash balance.
Update portfolio holdings.
Create a transaction record.
Show a transaction success message.
Sell Behavior
User selects Sell.
Enters the quantity.
Validate available holdings.
Calculate estimated sale value.
User confirms the transaction.
Update portfolio holdings.
Update demo cash balance.
Save transaction history.

All trading operations are simulated. Do not imply real cryptocurrency purchases or connect to a real exchange without explicit integration.

10. Logout and Login
Logout

When a user clicks Logout:

Display a confirmation dialog.
If confirmed, clear the authentication session.
Redirect to /login.
Login Page

Create a simple login page with:

Brand logo.
Welcome heading.
Email input.
Password input.
Remember me checkbox.
Login button.

For the initial demo, use mock authentication rather than pretending to provide production-grade account security.

11. Component Architecture

Organize the application into reusable components.

Suggested folder structure:

text
crypto-trading-app/
│
├── public/
│   └── assets/
│
├── src/
│   ├── assets/
│   │
│   ├── components/
│   │   ├── Sidebar.jsx
│   │   ├── Header.jsx
│   │   ├── MarketOverview.jsx
│   │   ├── CoinTable.jsx
│   │   ├── CoinRow.jsx
│   │   ├── SearchBar.jsx
│   │   ├── PortfolioChart.jsx
│   │   ├── StatCard.jsx
│   │   ├── TradePanel.jsx
│   │   ├── FilterBar.jsx
│   │   └── ConfirmDialog.jsx
│   │
│   ├── pages/
│   │   ├── Home.jsx
│   │   ├── Search.jsx
│   │   ├── Portfolio.jsx
│   │   ├── Transactions.jsx
│   │   ├── Trade.jsx
│   │   └── Login.jsx
│   │
│   ├── context/
│   │   ├── AuthContext.jsx
│   │   └── PortfolioContext.jsx
│   │
│   ├── data/
│   │   └── mockCoins.js
│   │
│   ├── hooks/
│   │   └── usePortfolio.js
│   │
│   ├── utils/
│   │   ├── formatCurrency.js
│   │   └── calculations.js
│   │
│   ├── styles/
│   │   ├── global.css
│   │   ├── layout.css
│   │   └── components.css
│   │
│   ├── App.jsx
│   └── main.jsx
│
├── index.html
├── package.json
└── vite.config.js

12. Routing Configuration

Use React Router DOM.

Page	Route
Home	/
Search	/search
Portfolio	/portfolio
Transaction History	/transactions
Trading	/trade/:coinId
Login	/login

All authenticated pages should share the same application layout.

The sidebar should remain consistent when navigating between pages.

13. Responsive Design
Desktop
Fixed sidebar around 240px wide.
Main content takes the remaining width.
Tables use full available width.
Dashboard uses a comfortable maximum content width.
Consistent spacing between sections.
Tablet
Sidebar becomes narrower or collapsible.
Tables remain scrollable.
Summary cards adapt to two columns.
Mobile
Replace desktop sidebar with a compact bottom navigation or mobile drawer.
Use a two-column layout for summary cards.
Make tables horizontally scrollable.
Keep important prices visible.
Trading panel should fit the screen.
Inputs and buttons should be touch-friendly.
14. Interaction and Animation Guidelines

Keep animations subtle and purposeful.

Sidebar navigation: quick color transition.
Buttons: subtle hover and pressed states.
Tables: light hover highlight.
Charts: smooth data transitions.
Dialogs: short fade and scale animation.
Page transitions: subtle fade, if needed.

Avoid:

Large animated backgrounds.
Constantly moving elements.
Excessive bouncing.
Flashing market indicators.
Unnecessary loading animations.

Provide skeleton loading states for market data.

15. Data and Functionality Requirements

The application must not be just a static visual prototype.

Implement the following:

Functional React Router navigation.
Search functionality.
Cryptocurrency filters.
Sortable transaction history.
Working buy/sell simulation.
Portfolio calculations.
Persistent transaction history.
LocalStorage persistence.
Responsive sidebar.
Logout confirmation.
Form validation.
Loading and error states.
Empty states.

Use CoinGecko or another suitable market-data API for real market information. Handle API failures gracefully with clearly identified sample data.

Never mix sample and live data without indicating which is being displayed.

16. Final Design Expectations

The finished application should look like a real, professionally designed fintech product.

Prioritize:

Clean visual hierarchy.
Consistent spacing.
Excellent typography.
Natural, restrained colors.
Simple and functional navigation.
Readable financial tables.
Realistic financial information.
Responsive layouts.
Functional interactions.
Maintainable React architecture.

Most important: Do not make the interface look like a generic AI-generated dashboard. It should feel intentionally designed by a product designer, with practical layouts, understated styling, and a strong focus on usability.

The final result should be polished, minimal, trustworthy, and ready to demonstrate as a modern cryptocurrency trading platform.