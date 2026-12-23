/* Filing deadlines shown on the General Information page.
   Built-in copy; the admin dashboard (Tax figures & deadlines → Filing deadlines) overrides it. */
window.TAX_DEADLINES = {
  lastUpdated: "2026-12-22",
  itemLabel: "What’s due",
  years: [ { label: "Due date", sub: "Tax year 2026 · Tax season 2027" } ],
  sections: [
    { title: "Individuals", rows: [
      ["4th-quarter 2026 estimated tax payment (Form 1040-ES)", "Friday, January 15, 2027"],
      ["Individual returns and tax payments (Form 1040); last day to request an extension (Form 4868)", "Thursday, April 15, 2027"],
      ["1st-quarter 2027 estimated tax payment", "Thursday, April 15, 2027"],
      ["U.S. citizens and residents living abroad (automatic 2-month extension to file)", "Tuesday, June 15, 2027"],
      ["2nd-quarter 2027 estimated tax payment", "Tuesday, June 15, 2027"],
      ["3rd-quarter 2027 estimated tax payment", "Wednesday, September 15, 2027"],
      ["Extended individual returns (if Form 4868 was filed)", "Friday, October 15, 2027"]
    ]},
    { title: "Businesses and employers", rows: [
      ["Forms W-2 and 1099-NEC to workers (and W-2 to the SSA)", "Monday, February 1, 2027"],
      ["Partnerships and S corporations (Forms 1065, 1120-S)", "Monday, March 15, 2027"],
      ["C corporations (Form 1120)", "Thursday, April 15, 2027"],
      ["Extended partnership and S corporation returns", "Wednesday, September 15, 2027"],
      ["Extended C corporation returns", "Friday, October 15, 2027"]
    ]},
    { title: "Tax-exempt organizations", rows: [
      ["Form 990-series returns (calendar-year organizations)", "Monday, May 17, 2027"],
      ["Extended Form 990-series returns", "Monday, November 15, 2027"]
    ]}
  ],
  sources: [
    { name: "IRS Publication 509, Tax Calendars", url: "https://www.irs.gov/pub509" },
    { name: "IRS: When to file", url: "https://www.irs.gov/filing/individuals/when-to-file" }
  ]
};
