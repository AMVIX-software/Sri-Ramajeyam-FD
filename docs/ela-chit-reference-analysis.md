# Ela Chit (ஏலச் சீட்டு) Reference Poster Analysis

## Source Material Boundary
The five supplied reference schedules reflect printed Ela Chit charts with varying monthly contributions and varying scheduled payouts. They are **example schedules only** and do **not** establish auction bidding mechanics, discount splits, dividend distribution rules, organizer commission percentages, or prize-selection policies.

Therefore:
- `ELA_CHIT` does **not** use the Regular Chit formula (`initialPayout + (m - 1) × monthlyIncrement`).
- `ELA_CHIT` does **not** apply the Regular Chit `₹300` post-disbursement increment.
- Reference templates are editable starting points stored in `src/lib/ela-chit-templates.ts` in exact integer rupees/paise without rounding.

## Reference Plans Reproduced

### Plan A — 12-Month ₹5,000 (Starts Sep 2026)
- Contributions (₹): `5000, 4500, 4550, 4600, 4650, 4700, 4750, 4800, 4850, 4900, 4950, 5000`
- Scheduled Payouts (₹): `47580, 48160, 48740, 49320, 50400, 51730, 53060, 54390, 55720, 57300, 58880, 60460`
- Notice payout increment shifts across cycles (+580 in cycles 1–4, +1080 in cycle 5, +1330 in cycles 6–9, +1580 in cycles 10–12), proving a fixed linear formula cannot represent `ELA_CHIT`.

### Plan B — 20-Cycle ₹10,000 (Cycle Numbers Only)
- Contributions (₹): `10000, 10000, 8000, 8160, 8320, 8480, 8640, 8800, 8960, 9080, 9200, 9320, 9440, 9560, 9640, 9760, 9840, 9920, 10000, 10000`
- Scheduled Payouts (₹): `150000, 152000, 154000, 156000, 158000, 160000, 162000, 164000, 166000, 169200, 171600, 174000, 176800, 179200, 182400, 185200, 188400, 191600, 194800, 198000`
- Because the poster provides cycle numbers without calendar dates, `dueDate` remains optional (`null` unless explicitly entered).

### Plan C — 12-Month ₹10,000 (Starts Nov 2026)
- Contributions (₹): `10000, 9000, 9100, 9200, 9300, 9400, 9500, 9600, 9700, 9800, 9900, 10000`
- Scheduled Payouts (₹): `95160, 96320, 97480, 98640, 100800, 103480, 106120, 108780, 111440, 114600, 117760, 120920`

### Plan D — 12-Month ₹1,000 (Starts Nov 2026)
- Contributions (₹): `1000, 900, 910, 920, 930, 940, 950, 960, 970, 980, 990, 1000`
- Scheduled Payouts (₹): `9520, 9640, 9760, 9880, 10100, 10370, 10640, 10910, 11180, 11500, 11820, 12140`

### Plan E — 12-Month ₹2,500 (Starts Nov 2026)
- Contributions (₹): `2500, 2250, 2275, 2300, 2325, 2350, 2375, 2400, 2425, 2450, 2475, 2500`
- Scheduled Payouts (₹): `23790, 24080, 24370, 24660, 25200, 25865, 26530, 27195, 27860, 28650, 29440, 30230`
