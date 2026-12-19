export default function SmartContracts() {
  const contracts = [
    { name: "RegisterMember", trigger: "KYC approval", inputs: ["entityDID", "memberType", "creditLimit"], output: "Member record on-chain", desc: "Mints a verified member record in Fabric world state. Called when admin approves KYC." },
    { name: "TokenizeCollateral", trigger: "Borrower deposits bonds", inputs: ["borrowerDID", "isin", "quantity", "marketValue", "haircutRate"], output: "CollateralToken minted", desc: "Creates a digital ownership certificate for the pledged bond. Bond stays in NSDL/CDSL — only ownership record moves on-chain (collateral immobilisation)." },
    { name: "CreateRepoTrade", trigger: "Trade matched on NSE", inputs: ["tradeId", "borrowerDID", "lenderDID", "collateralTokenId", "faceValue", "readyLegValue", "repoRate", "tenor", "maturityDate", "settlementCycle"], output: "RepoTrade, both orgs must endorse", desc: "Creates the bilateral signed repo contract. Requires endorsement from both counterparty organisations." },
    { name: "ExecuteReadyLeg", trigger: "Admin settles Leg 1", inputs: ["tradeId", "clearingBankRef"], output: "Trade → ACTIVE, collateral → LOCKED", desc: "Records ready leg settlement. Locks the collateral token to the trade." },
    { name: "MarkToMarket", trigger: "Nightly cron (FIMMDA prices)", inputs: ["tradeId", "newMarketPrice", "newHaircutRate"], output: "Updated collateral value, margin call if shortfall", desc: "Revalues collateral at latest FIMMDA price. Fires MarginCallRequired event if coverage drops below 100%." },
    { name: "TriggerMarginCall", trigger: "MTM detects shortfall", inputs: ["tradeId", "shortfallAmount"], output: "MarginCall record on-chain", desc: "Creates an immutable MarginCall record. Pauses new orders from the defaulting borrower." },
    { name: "ExecuteForwardLeg", trigger: "Admin settles Leg 2", inputs: ["tradeId", "clearingBankRef"], output: "Trade → SETTLED, collateral → AVAILABLE", desc: "Records forward leg settlement. Releases collateral token back to borrower." },
    { name: "RolloverTrade", trigger: "Admin approves rollover", inputs: ["tradeId", "newRate", "newTenor", "netCashRef"], output: "Old contract ROLLED, new RepoTrade", desc: "Archives old contract, creates new one with updated terms. Records the clearing corporation net settlement amount." },
    { name: "FlagISINIneligible", trigger: "Corporate action / downgrade", inputs: ["isin", "reason", "effectiveDate"], output: "ISIN removed from all baskets", desc: "Marks bond ineligible. Prevents new tokenization. Notifies affected members." },
    { name: "RevokeMembership", trigger: "Admin: default or breach", inputs: ["entityDID", "reason"], output: "Member frozen, SGF waterfall triggered", desc: "Freezes all active trades. Blocks new orders. Triggers Settlement Guarantee Fund default waterfall." },
    { name: "QueryTradeHistory", trigger: "Explorer / audit request", inputs: ["tradeId"], output: "Full immutable lifecycle log", desc: "Returns complete on-chain history of a trade. Read-only evaluate transaction." },
  ];

  return (
    <div className="mx-auto max-w-5xl p-6">
      <h1 className="text-2xl font-semibold text-slate-900">Smart Contract Library</h1>
      <p className="mt-1 text-sm text-slate-500">All deployed Hyperledger Fabric chaincode functions · Go · channel: repochannel · cc: repo</p>

      <div className="mt-4 rounded-lg bg-blue-50 px-4 py-2 text-xs text-blue-700">
        Currently running on <strong>MockLedger</strong>. Set <code>LEDGER=fabric</code> to use real Hyperledger Fabric v2.5.
      </div>

      <div className="mt-5 space-y-3">
        {contracts.map((c) => (
          <div key={c.name} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2">
              <code className="rounded bg-slate-900 px-2 py-1 text-sm font-semibold text-white">{c.name}</code>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-500">{c.trigger}</span>
            </div>
            <p className="mt-2 text-sm text-slate-700">{c.desc}</p>
            <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Inputs</p>
                <div className="mt-1 space-y-0.5">{c.inputs.map((inp, i) => <p key={i} className="font-mono text-xs text-slate-600">{inp}</p>)}</div>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Output</p>
                <p className="mt-1 text-xs text-slate-600">{c.output}</p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
