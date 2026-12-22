/* ==========================================================================
   TAX LAWS UPDATE: key tax figures shown on the website.
   (Temporary: this file will be replaced by the admin dashboard.)
   - lastUpdated: date shown at the top of the page (YYYY-MM-DD)
   - years: one column per tax year (left to right)
   - each row: [ "Item", "value for 1st year", "value for 2nd year" ]
   ========================================================================== */
window.TAX_UPDATES = {
  lastUpdated: "2026-12-21",
  years: [
    { label: "For tax year 2026", sub: "Tax season 2027" },
    { label: "For tax year 2027", sub: "Tax season 2028" }
  ],
  sections: [
    { title: "Standard deduction", rows: [
      ["Single / Married filing separately", "$16,100", "$16,600"],
      ["Married filing jointly", "$32,200", "$33,200"],
      ["Head of household", "$24,150", "$24,925"],
      ["Senior deduction (age 65+, per person)", "$6,000", "$6,000"]
    ]},
    { title: "Child Tax Credit", rows: [
      ["Maximum per child (under 17)", "$2,200", "$2,300"],
      ["Refundable portion (ACTC)", "$1,700", "$1,800"],
      ["Credit for other dependents", "$500", "$500"],
      ["Phase-out begins (MAGI)", "$200,000 / $400,000 joint", "$200,000 / $400,000 joint"]
    ]},
    { title: "Earned Income Tax Credit (maximum)", rows: [
      ["No qualifying children", "$664", "Pending"],
      ["One qualifying child", "$4,427", "Pending"],
      ["Two qualifying children", "$7,316", "Pending"],
      ["Three or more children", "$8,231", "$8,496"]
    ]},
    { title: "Education credits", rows: [
      ["American Opportunity Credit (per student)", "$2,500", "$2,500"],
      ["Lifetime Learning Credit (per return)", "$2,000", "$2,000"],
      ["Phase-out range (MAGI)", "$80,000–$90,000 / $160,000–$180,000 joint", "$80,000–$90,000 / $160,000–$180,000 joint"]
    ]},
    { title: "Other figures", rows: [
      ["Adoption credit (maximum)", "$17,670", "$18,250"],
      ["Annual gift exclusion", "$19,000", "$20,000"],
      ["Estate tax exclusion", "$15,000,000", "$15,480,000"]
    ]},
    { title: "Tax brackets: Single (taxable income)", rows: [
      ["10%", "Up to $12,400", "Up to $12,800"],
      ["12%", "Over $12,400", "Over $12,800"],
      ["22%", "Over $50,400", "Over $52,025"],
      ["24%", "Over $105,700", "Over $109,125"],
      ["32%", "Over $201,775", "Over $208,325"],
      ["35%", "Over $256,225", "Over $264,550"],
      ["37%", "Over $640,600", "Over $661,375"]
    ]},
    { title: "Tax brackets: Married filing jointly (taxable income)", rows: [
      ["10%", "Up to $24,800", "Up to $25,600"],
      ["12%", "Over $24,800", "Over $25,600"],
      ["22%", "Over $100,800", "Over $104,050"],
      ["24%", "Over $211,400", "Over $218,250"],
      ["32%", "Over $403,550", "Over $416,650"],
      ["35%", "Over $512,450", "Over $529,100"],
      ["37%", "Over $768,700", "Over $793,650"]
    ]}
  ],
  sources: [
    { name: "IRS: tax year 2026 adjustments (IR-2025-103, Rev. Proc. 2025-32)", url: "https://www.irs.gov/newsroom/irs-releases-tax-inflation-adjustments-for-tax-year-2026-including-amendments-from-the-one-big-beautiful-bill" },
    { name: "IRS: tax year 2027 adjustments (IR-2026-133, Rev. Proc. 2026-35)", url: "https://www.irs.gov/newsroom/irs-releases-tax-inflation-adjustments-for-tax-year-2027-taxpayers-continue-to-benefit-from-the-working-families-tax-cuts" }
  ]
};
