/* mretail — Domain Data, GST Math & Shared Shell Helpers
   Matches backend/docs/v1-requirements.md and backend/docs/v1-db.md
*/

window.MRetail = (() => {
  const SHOPS = [
    {
      id: 'shop-1',
      legalName: 'Aarav Mart & Traders',
      shortName: 'Aarav Mart — Pune',
      address: 'Plot 14, Market Yard, Gultekdi, Pune, Maharashtra 411037',
      stateCode: '27',
      stateName: 'Maharashtra',
      gstin: '27AABCA8421K1Z5',
      phone: '+91 98220 41890',
      fy: '2026-27',
      retailTaxMode: 'inclusive',
      wholesaleTaxMode: 'exclusive',
    },
    {
      id: 'shop-2',
      legalName: 'Aarav Wholesale Depot',
      shortName: 'Aarav Depot — Nashik',
      address: 'Unit 8, Satpur MIDC Road, Nashik, Maharashtra 422007',
      stateCode: '27',
      stateName: 'Maharashtra',
      gstin: '27AABCA8421K2Z4',
      phone: '+91 98220 41899',
      fy: '2026-27',
      retailTaxMode: 'inclusive',
      wholesaleTaxMode: 'exclusive',
    },
  ];

  const BASE_UNITS = [
    { id: 'u-piece', name: 'piece', code: 'PCS', baseUnitId: null, factor: 1 },
    { id: 'u-kg', name: 'kg', code: 'KG', baseUnitId: null, factor: 1 },
    { id: 'u-ltr', name: 'ltr', code: 'LTR', baseUnitId: null, factor: 1 },
  ];

  const DERIVED_UNITS = [
    { id: 'u-box12', name: '12 piece box', code: 'BOX12', baseUnitId: 'u-piece', factor: 12 },
    { id: 'u-pack6', name: '6 piece pack', code: 'PK6', baseUnitId: 'u-piece', factor: 6 },
    { id: 'u-bag25', name: '25 kg sack', code: 'BAG25', baseUnitId: 'u-kg', factor: 25 },
    { id: 'u-bag10', name: '10 kg bag', code: 'BAG10', baseUnitId: 'u-kg', factor: 10 },
    { id: 'u-crate6', name: '6 ltr crate', code: 'CRT6', baseUnitId: 'u-ltr', factor: 6 },
    { id: 'u-tin15', name: '15 ltr tin', code: 'TIN15', baseUnitId: 'u-ltr', factor: 15 },
  ];

  const ALL_UNITS = [...BASE_UNITS, ...DERIVED_UNITS];

  function getUnitsForBase(baseUnitId) {
    return ALL_UNITS.filter(u => u.id === baseUnitId || u.baseUnitId === baseUnitId);
  }

  function getUnitById(id) {
    return ALL_UNITS.find(u => u.id === id) || BASE_UNITS[0];
  }

  const PRODUCTS = [
    {
      id: 'p-1',
      name: 'Amul Pure Ghee 1L Tin',
      sku: 'AML-GH-1L',
      type: 'physical',
      category: 'Dairy & Oils',
      unitId: 'u-ltr',
      hsn: '04059020',
      gstPercent: 12,
      trackBatch: true,
      trackExpiry: true,
      isActive: true,
      usedOnDocs: true,
      docCount: 19,
      purchaseCount: 4,
      saleCount: 15,
      suggestedRate: 645,
      reorderLevel: 15,
      lots: [
        { id: 'l-101', batchNo: 'GH26-08A', expiryDate: '2026-11-20', qtyOnHand: 3, unitCost: 562.00, hsn: '04059020', gstPercent: 12, source: 'PB/2026-27/0012' },
        { id: 'l-102', batchNo: 'GH26-10C', expiryDate: '2026-12-28', qtyOnHand: 14, unitCost: 568.50, hsn: '04059020', gstPercent: 12, source: 'PB/2026-27/0041' },
        { id: 'l-103', batchNo: 'GH26-11F', expiryDate: '2027-04-15', qtyOnHand: 36, unitCost: 574.00, hsn: '04059020', gstPercent: 12, source: 'PB/2026-27/0078' },
      ],
    },
    {
      id: 'p-2',
      name: 'Tata Sampann Toor Dal',
      sku: 'TAT-TD-1K',
      type: 'physical',
      category: 'Staples',
      unitId: 'u-kg',
      hsn: '07136000',
      gstPercent: 5,
      trackBatch: false,
      trackExpiry: true,
      isActive: true,
      usedOnDocs: true,
      docCount: 31,
      purchaseCount: 6,
      saleCount: 25,
      suggestedRate: 178,
      reorderLevel: 30,
      lots: [
        { id: 'l-201', batchNo: null, expiryDate: '2027-01-12', qtyOnHand: 8, unitCost: 148.00, hsn: '07136000', gstPercent: 5, source: 'PB/2026-27/0033' },
        { id: 'l-202', batchNo: null, expiryDate: '2027-06-30', qtyOnHand: 65, unitCost: 151.50, hsn: '07136000', gstPercent: 5, source: 'PB/2026-27/0081' },
      ],
    },
    {
      id: 'p-3',
      name: 'Havells 9W Cool Day LED Bulb',
      sku: 'HVL-LED-9W',
      type: 'physical',
      category: 'Electricals',
      unitId: 'u-piece',
      hsn: '85395200',
      gstPercent: 18,
      trackBatch: true,
      trackExpiry: false,
      isActive: true,
      usedOnDocs: true,
      docCount: 14,
      purchaseCount: 3,
      saleCount: 11,
      suggestedRate: 110,
      reorderLevel: 24,
      lots: [
        { id: 'l-301', batchNo: 'HV-9W-441', expiryDate: null, qtyOnHand: 48, unitCost: 78.40, hsn: '85395200', gstPercent: 18, source: 'PB/2026-27/0052' },
        { id: 'l-302', batchNo: 'HV-9W-509', expiryDate: null, qtyOnHand: 96, unitCost: 81.00, hsn: '85395200', gstPercent: 18, source: 'PB/2026-27/0089' },
      ],
    },
    {
      id: 'p-4',
      name: 'Fortune Kachi Ghani Mustard Oil',
      sku: 'FRT-MO-1L',
      type: 'physical',
      category: 'Dairy & Oils',
      unitId: 'u-ltr',
      hsn: '15149920',
      gstPercent: 5,
      trackBatch: true,
      trackExpiry: true,
      isActive: true,
      usedOnDocs: true,
      docCount: 24,
      purchaseCount: 5,
      saleCount: 19,
      suggestedRate: 168,
      reorderLevel: 20,
      lots: [
        { id: 'l-401', batchNo: 'FM-2609B', expiryDate: '2027-02-20', qtyOnHand: 24, unitCost: 142.00, hsn: '15149920', gstPercent: 5, source: 'PB/2026-27/0064' },
        { id: 'l-402', batchNo: 'FM-2611K', expiryDate: '2027-05-18', qtyOnHand: 60, unitCost: 145.00, hsn: '15149920', gstPercent: 5, source: 'PB/2026-27/0091' },
      ],
    },
    {
      id: 'p-5',
      name: 'Milton Thermosteel Flip Lid Flask 1L',
      sku: 'MLT-FLK-1L',
      type: 'physical',
      category: 'Home & Kitchen',
      unitId: 'u-piece',
      hsn: '96170011',
      gstPercent: 18,
      trackBatch: false,
      trackExpiry: false,
      isActive: true,
      usedOnDocs: true,
      docCount: 9,
      purchaseCount: 2,
      saleCount: 7,
      suggestedRate: 995,
      reorderLevel: 6,
      lots: [
        { id: 'l-501', batchNo: null, expiryDate: null, qtyOnHand: 18, unitCost: 760.00, hsn: '96170011', gstPercent: 18, source: 'OS/2026-27/0001' },
      ],
    },
    {
      id: 'p-6',
      name: 'Local Delivery & Unloading',
      sku: 'SRV-DEL-01',
      type: 'service',
      category: 'Services',
      unitId: 'u-piece',
      hsn: '996511',
      gstPercent: 18,
      trackBatch: false,
      trackExpiry: false,
      isActive: true,
      usedOnDocs: true,
      docCount: 16,
      purchaseCount: 0,
      saleCount: 16,
      suggestedRate: 150,
      reorderLevel: 0,
      lots: [],
    },
    {
      id: 'p-7',
      name: 'Dabur Chyawanprash 500g Jar',
      sku: 'DBR-CHY-500',
      type: 'physical',
      category: 'Wellness',
      unitId: 'u-piece',
      hsn: '30049011',
      gstPercent: 12,
      trackBatch: true,
      trackExpiry: true,
      isActive: true,
      usedOnDocs: true,
      docCount: 11,
      purchaseCount: 2,
      saleCount: 9,
      suggestedRate: 235,
      reorderLevel: 10,
      lots: [
        { id: 'l-701', batchNo: 'DC-8812', expiryDate: '2026-12-19', qtyOnHand: 6, unitCost: 194.00, hsn: '30049011', gstPercent: 12, source: 'PB/2026-27/0029' },
        { id: 'l-702', batchNo: 'DC-9204', expiryDate: '2027-08-30', qtyOnHand: 22, unitCost: 198.00, hsn: '30049011', gstPercent: 12, source: 'PB/2026-27/0085' },
      ],
    },
    {
      id: 'p-8',
      name: 'India Gate Basmati Classic',
      sku: 'IGB-CL-1K',
      type: 'physical',
      category: 'Staples',
      unitId: 'u-kg',
      hsn: '10063020',
      gstPercent: 5,
      trackBatch: false,
      trackExpiry: true,
      isActive: true,
      usedOnDocs: true,
      docCount: 27,
      purchaseCount: 5,
      saleCount: 22,
      suggestedRate: 192,
      reorderLevel: 40,
      lots: [
        { id: 'l-801', batchNo: null, expiryDate: '2027-09-15', qtyOnHand: 115, unitCost: 162.00, hsn: '10063020', gstPercent: 5, source: 'PB/2026-27/0077' },
      ],
    },
    {
      id: 'p-9',
      name: 'Prestige Svachh Pressure Cooker 5L',
      sku: 'PRS-PC-5L',
      type: 'physical',
      category: 'Home & Kitchen',
      unitId: 'u-piece',
      hsn: '76151011',
      gstPercent: 12,
      trackBatch: false,
      trackExpiry: false,
      isActive: true,
      usedOnDocs: true,
      docCount: 6,
      purchaseCount: 2,
      saleCount: 4,
      suggestedRate: 2180,
      reorderLevel: 5,
      lots: [
        { id: 'l-901', batchNo: null, expiryDate: null, qtyOnHand: 4, unitCost: 1790.00, hsn: '76151011', gstPercent: 12, source: 'PB/2026-27/0048' },
      ],
    },
    {
      id: 'p-10',
      name: 'Appliance Setup & Installation',
      sku: 'SRV-INS-02',
      type: 'service',
      category: 'Services',
      unitId: 'u-piece',
      hsn: '998717',
      gstPercent: 18,
      trackBatch: false,
      trackExpiry: false,
      isActive: true,
      usedOnDocs: false,
      docCount: 0,
      purchaseCount: 0,
      saleCount: 0,
      suggestedRate: 350,
      reorderLevel: 0,
      lots: [],
    },
    {
      id: 'p-11',
      name: 'Aashirvaad Shudh Chakki Atta',
      sku: 'ASH-AT-1K',
      type: 'physical',
      category: 'Staples',
      unitId: 'u-kg',
      hsn: '11010000',
      gstPercent: 5,
      trackBatch: true,
      trackExpiry: true,
      isActive: true,
      usedOnDocs: true,
      docCount: 42,
      purchaseCount: 9,
      saleCount: 33,
      suggestedRate: 54,
      reorderLevel: 50,
      lots: [
        { id: 'l-1101', batchNo: 'AT-2610E', expiryDate: '2026-12-22', qtyOnHand: 20, unitCost: 44.50, hsn: '11010000', gstPercent: 5, source: 'PB/2026-27/0066' },
        { id: 'l-1102', batchNo: 'AT-2611M', expiryDate: '2027-02-14', qtyOnHand: 180, unitCost: 45.20, hsn: '11010000', gstPercent: 5, source: 'PB/2026-27/0094' },
      ],
    },
    {
      id: 'p-12',
      name: 'Anchor Roma 6A Modular Switch',
      sku: 'ANC-SW-6A',
      type: 'physical',
      category: 'Electricals',
      unitId: 'u-piece',
      hsn: '85365020',
      gstPercent: 18,
      trackBatch: true,
      trackExpiry: false,
      isActive: true,
      usedOnDocs: true,
      docCount: 18,
      purchaseCount: 3,
      saleCount: 15,
      suggestedRate: 42,
      reorderLevel: 48,
      lots: [
        { id: 'l-1201', batchNo: 'AN-6A-108', expiryDate: null, qtyOnHand: 240, unitCost: 29.80, hsn: '85365020', gstPercent: 18, source: 'PB/2026-27/0057' },
      ],
    },
    {
      id: 'p-13',
      name: 'Unpackaged Loose Jaggery (Organic)',
      sku: 'ORG-JAG-1K',
      type: 'physical',
      category: 'Staples',
      unitId: 'u-kg',
      hsn: '17011310',
      gstPercent: 0,
      trackBatch: false,
      trackExpiry: false,
      isActive: true,
      usedOnDocs: true,
      docCount: 12,
      purchaseCount: 3,
      saleCount: 9,
      suggestedRate: 92,
      reorderLevel: 20,
      lots: [
        { id: 'l-1301', batchNo: null, expiryDate: null, qtyOnHand: 44, unitCost: 74.00, hsn: '17011310', gstPercent: 0, source: 'PB/2026-27/0072' },
      ],
    },
    {
      id: 'p-14',
      name: 'Bajaj Majesty 1200W Dry Iron',
      sku: 'BAJ-IR-1200',
      type: 'physical',
      category: 'Appliances',
      unitId: 'u-piece',
      hsn: '85164000',
      gstPercent: 18,
      trackBatch: false,
      trackExpiry: false,
      isActive: true,
      usedOnDocs: false,
      docCount: 0,
      purchaseCount: 0,
      saleCount: 0,
      suggestedRate: 790,
      reorderLevel: 5,
      lots: [
        { id: 'l-1401', batchNo: null, expiryDate: null, qtyOnHand: 11, unitCost: 620.00, hsn: '85164000', gstPercent: 18, source: 'OS/2026-27/0002' },
      ],
    },
    {
      id: 'p-15',
      name: 'Red Bull Energy Drink 250ml Can',
      sku: 'RBL-ED-250',
      type: 'physical',
      category: 'Beverages',
      unitId: 'u-piece',
      hsn: '22021090',
      gstPercent: 28,
      trackBatch: true,
      trackExpiry: true,
      isActive: true,
      usedOnDocs: true,
      docCount: 22,
      purchaseCount: 4,
      saleCount: 18,
      suggestedRate: 125,
      reorderLevel: 24,
      lots: [
        { id: 'l-1501', batchNo: 'RB-2607Z', expiryDate: '2027-03-10', qtyOnHand: 48, unitCost: 98.50, hsn: '22021090', gstPercent: 28, source: 'PB/2026-27/0083' },
      ],
    },
    {
      id: 'p-16',
      name: 'Surf Excel Matic Liquid 1L',
      sku: 'SRF-ML-1L',
      type: 'physical',
      category: 'Home Care',
      unitId: 'u-ltr',
      hsn: '34025000',
      gstPercent: 18,
      trackBatch: false,
      trackExpiry: true,
      isActive: true,
      usedOnDocs: true,
      docCount: 15,
      purchaseCount: 3,
      saleCount: 12,
      suggestedRate: 245,
      reorderLevel: 12,
      lots: [
        { id: 'l-1601', batchNo: null, expiryDate: '2027-11-30', qtyOnHand: 30, unitCost: 196.00, hsn: '34025000', gstPercent: 18, source: 'PB/2026-27/0088' },
      ],
    },
    {
      id: 'p-17',
      name: 'Crompton HighSpeed Ceiling Fan 1200mm',
      sku: 'CRM-FN-1200',
      type: 'physical',
      category: 'Appliances',
      unitId: 'u-piece',
      hsn: '84145120',
      gstPercent: 18,
      trackBatch: true,
      trackExpiry: false,
      isActive: true,
      usedOnDocs: true,
      docCount: 8,
      purchaseCount: 2,
      saleCount: 6,
      suggestedRate: 2450,
      reorderLevel: 4,
      lots: [
        { id: 'l-1701', batchNo: 'CR-FN-221', expiryDate: null, qtyOnHand: 9, unitCost: 1980.00, hsn: '84145120', gstPercent: 18, source: 'PB/2026-27/0070' },
      ],
    },
    {
      id: 'p-18',
      name: 'Tata Salt Vacuum Evaporated',
      sku: 'TAT-SLT-1K',
      type: 'physical',
      category: 'Staples',
      unitId: 'u-kg',
      hsn: '25010010',
      gstPercent: 0,
      trackBatch: false,
      trackExpiry: false,
      isActive: true,
      usedOnDocs: true,
      docCount: 51,
      purchaseCount: 10,
      saleCount: 41,
      suggestedRate: 28,
      reorderLevel: 40,
      lots: [
        { id: 'l-1801', batchNo: null, expiryDate: null, qtyOnHand: 132, unitCost: 22.40, hsn: '25010010', gstPercent: 0, source: 'PB/2026-27/0095' },
      ],
    },
    {
      id: 'p-19',
      name: 'Organic Cold-Pressed Groundnut Oil',
      sku: 'ORG-GN-1L',
      type: 'physical',
      category: 'Dairy & Oils',
      unitId: 'u-ltr',
      hsn: '15089091',
      gstPercent: 5,
      trackBatch: true,
      trackExpiry: true,
      isActive: true,
      usedOnDocs: false,
      docCount: 0,
      purchaseCount: 0,
      saleCount: 0,
      suggestedRate: 295,
      reorderLevel: 12,
      lots: [
        { id: 'l-1901', batchNo: 'GN-2611A', expiryDate: '2027-05-01', qtyOnHand: 18, unitCost: 242.00, hsn: '15089091', gstPercent: 5, source: 'OS/2026-27/0003' },
      ],
    },
    {
      id: 'p-20',
      name: 'Philips 20W LED Batten Tube',
      sku: 'PHL-BT-20W',
      type: 'physical',
      category: 'Electricals',
      unitId: 'u-piece',
      hsn: '94054200',
      gstPercent: 18,
      trackBatch: false,
      trackExpiry: false,
      isActive: true,
      usedOnDocs: true,
      docCount: 13,
      purchaseCount: 3,
      saleCount: 10,
      suggestedRate: 215,
      reorderLevel: 12,
      lots: [
        { id: 'l-2001', batchNo: null, expiryDate: null, qtyOnHand: 6, unitCost: 164.00, hsn: '94054200', gstPercent: 18, source: 'PB/2026-27/0062' },
      ],
    },
    {
      id: 'p-21',
      name: 'Bulk Packaging & Shrink Wrap',
      sku: 'SRV-PKG-03',
      type: 'service',
      category: 'Services',
      unitId: 'u-piece',
      hsn: '998540',
      gstPercent: 18,
      trackBatch: false,
      trackExpiry: false,
      isActive: true,
      usedOnDocs: true,
      docCount: 7,
      purchaseCount: 0,
      saleCount: 7,
      suggestedRate: 85,
      reorderLevel: 0,
      lots: [],
    },
    {
      id: 'p-22',
      name: 'Old Gen 40W CFL Spiral Lamp (Legacy)',
      sku: 'LEG-CFL-40',
      type: 'physical',
      category: 'Electricals',
      unitId: 'u-piece',
      hsn: '85393110',
      gstPercent: 18,
      trackBatch: false,
      trackExpiry: false,
      isActive: false,
      usedOnDocs: true,
      docCount: 5,
      purchaseCount: 1,
      saleCount: 4,
      suggestedRate: 145,
      reorderLevel: 0,
      lots: [
        { id: 'l-2201', batchNo: null, expiryDate: null, qtyOnHand: 0, unitCost: 112.00, hsn: '85393110', gstPercent: 18, source: 'OS/2026-27/0001' },
      ],
    },
  ];

  const CUSTOMERS = [
    {
      id: 'c-cash',
      name: 'Walk-in (Cash)',
      phone: '',
      address: 'Counter Cash Sale',
      stateCode: null,
      stateName: null,
      gstin: null,
      isCash: true,
      balance: 0,
      sameDayCreditAvailable: 450.00,
      sameDayCreditRef: 'CN/2026-27/0011',
      unappliedCredit: 0,
    },
    {
      id: 'c-1',
      name: 'Mehta Provision Stores',
      phone: '+91 98231 55102',
      address: 'Shop 4, Shivaji Nagar, Pune 411005',
      stateCode: '27',
      stateName: 'Maharashtra',
      gstin: '27AAACM9102R1Z8',
      isCash: false,
      balance: 34280.00,
      unappliedCredit: 1250.00,
    },
    {
      id: 'c-2',
      name: 'Patel Hardware & Distributors',
      phone: '+91 98250 77319',
      address: 'Ring Road, Adajan, Surat, Gujarat 395009',
      stateCode: '24',
      stateName: 'Gujarat',
      gstin: '24AABCP4418M1Z2',
      isCash: false,
      balance: 68450.00,
      unappliedCredit: 0,
    },
    {
      id: 'c-3',
      name: 'Kulkarni General & Kirana',
      phone: '+91 97640 12084',
      address: 'Kothrud Depot Rd, Pune 411038',
      stateCode: '27',
      stateName: 'Maharashtra',
      gstin: null,
      isCash: false,
      balance: 19620.00,
      unappliedCredit: 0,
    },
    {
      id: 'c-4',
      name: 'Sahyadri Hospitality Pvt Ltd',
      phone: '+91 98204 88120',
      address: 'Baner High Street, Pune 411045',
      stateCode: '27',
      stateName: 'Maharashtra',
      gstin: '27AADCS7821B1Z1',
      isCash: false,
      balance: 48910.00,
      unappliedCredit: 2400.00,
    },
    {
      id: 'c-5',
      name: 'Deccan Electricals Hub',
      phone: '+91 99001 44521',
      address: 'BTM Layout, Bengaluru, Karnataka 560076',
      stateCode: '29',
      stateName: 'Karnataka',
      gstin: '29AABFD3190H1Z6',
      isCash: false,
      balance: 27400.00,
      unappliedCredit: 0,
    },
  ];

  const RECENT_DOCS = [
    {
      id: 'd-1',
      docType: 'sale_invoice',
      label: 'Sale Invoice',
      docNo: 'INV/2026-27/0148',
      date: '2026-12-02',
      party: 'Mehta Provision Stores',
      saleType: 'Wholesale',
      supplyType: 'intra',
      status: 'posted',
      total: 24860.00,
      due: 14860.00,
    },
    {
      id: 'd-2',
      docType: 'sale_invoice',
      label: 'Sale Invoice',
      docNo: 'INV/2026-27/0147',
      date: '2026-12-02',
      party: 'Walk-in (Cash)',
      saleType: 'Retail',
      supplyType: 'intra',
      status: 'posted',
      total: 1845.00,
      due: 0,
    },
    {
      id: 'd-3',
      docType: 'sale_invoice',
      label: 'Sale Invoice',
      docNo: null,
      date: '2026-12-02',
      party: 'Patel Hardware & Distributors',
      saleType: 'Wholesale',
      supplyType: 'inter',
      status: 'draft',
      total: 41290.00,
      due: 41290.00,
    },
    {
      id: 'd-4',
      docType: 'receipt',
      label: 'Receipt',
      docNo: 'RCT/2026-27/0089',
      date: '2026-12-02',
      party: 'Sahyadri Hospitality Pvt Ltd',
      saleType: 'UPI',
      supplyType: null,
      status: 'posted',
      total: 18500.00,
      due: 0,
    },
    {
      id: 'd-5',
      docType: 'purchase_bill',
      label: 'Purchase Bill',
      docNo: 'PB/2026-27/0095',
      date: '2026-12-01',
      party: 'Deshmukh Agro Wholesale',
      saleType: 'Exclusive',
      supplyType: 'intra',
      status: 'posted',
      total: 52400.00,
      due: 22400.00,
    },
    {
      id: 'd-6',
      docType: 'credit_note',
      label: 'Credit Note',
      docNo: 'CN/2026-27/0011',
      date: '2026-12-02',
      party: 'Walk-in (Cash)',
      saleType: 'Goods Return',
      supplyType: 'intra',
      status: 'posted',
      total: 450.00,
      due: 0,
    },
    {
      id: 'd-7',
      docType: 'purchase_bill',
      label: 'Purchase Bill',
      docNo: null,
      date: '2026-12-01',
      party: 'Havells Regional Distributor',
      saleType: 'Exclusive',
      supplyType: 'intra',
      status: 'draft',
      total: 31680.00,
      due: 31680.00,
    },
    {
      id: 'd-8',
      docType: 'sale_invoice',
      label: 'Sale Invoice',
      docNo: 'INV/2026-27/0146',
      date: '2026-12-01',
      party: 'Deccan Electricals Hub',
      saleType: 'Wholesale',
      supplyType: 'inter',
      status: 'posted',
      total: 27400.00,
      due: 27400.00,
    },
  ];

  // Format currency in authentic Indian numbering (₹1,42,850.00)
  function formatINR(value, decimals = 2) {
    const num = Number(value || 0);
    const neg = num < 0;
    const abs = Math.abs(num);
    const formatted = abs.toLocaleString('en-IN', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
    return (neg ? '-₹' : '₹') + formatted;
  }

  function formatQty(value) {
    const num = Number(value || 0);
    return Number.isInteger(num) ? String(num) : num.toFixed(3).replace(/\.?0+$/, '');
  }

  function formatDateShort(iso) {
    if (!iso) return '—';
    const d = new Date(iso + 'T00:00:00');
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function isLotExpired(expiryDate, refDate = '2026-12-02') {
    if (!expiryDate) return false;
    return expiryDate < refDate;
  }

  function daysUntil(dateStr, refDate = '2026-12-02') {
    if (!dateStr) return null;
    const d1 = new Date(refDate + 'T00:00:00');
    const d2 = new Date(dateStr + 'T00:00:00');
    return Math.round((d2 - d1) / (1000 * 60 * 60 * 24));
  }

  function getProductOnHand(product) {
    if (product.type === 'service') return null;
    return product.lots.reduce((sum, l) => sum + Number(l.qtyOnHand || 0), 0);
  }

  function getProductSellableQty(product, refDate = '2026-12-02') {
    if (product.type === 'service') return null;
    return product.lots
      .filter(l => !isLotExpired(l.expiryDate, refDate))
      .reduce((sum, l) => sum + Number(l.qtyOnHand || 0), 0);
  }

  // Exact v1-requirements.md & v1-db.md Tax Math
  function round2(n) {
    return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
  }

  function computeLineTax({ qty, rate, discount, gstPercent, taxMode, supplyType }) {
    const grossRaw = Math.max(0, round2(qty * rate));
    const disc = Math.min(grossRaw, Math.max(0, round2(discount || 0)));
    const afterDisc = round2(grossRaw - disc);
    const ratePct = Number(gstPercent || 0);

    let taxable = 0;
    let totalTax = 0;
    let lineTotal = 0;

    if (taxMode === 'inclusive') {
      lineTotal = afterDisc;
      taxable = ratePct > 0 ? round2(afterDisc / (1 + ratePct / 100)) : afterDisc;
      totalTax = round2(afterDisc - taxable);
    } else {
      taxable = afterDisc;
      totalTax = round2(taxable * (ratePct / 100));
      lineTotal = round2(taxable + totalTax);
    }

    let cgst = 0;
    let sgst = 0;
    let igst = 0;

    if (supplyType === 'inter') {
      igst = totalTax;
    } else {
      cgst = round2(totalTax / 2);
      sgst = round2(totalTax - cgst);
    }

    return { taxable, cgst, sgst, igst, totalTax, lineTotal, discount: disc };
  }

  // Shared toast feedback
  function showToast(message, type = 'success') {
    let container = document.getElementById('mretail-toast-root');
    if (!container) {
      container = document.createElement('div');
      container.id = 'mretail-toast-root';
      container.className = 'fixed bottom-5 right-5 z-[100] flex flex-col gap-2 pointer-events-none';
      document.body.appendChild(container);
    }
    const el = document.createElement('div');
    const styles = {
      success: 'bg-[#161816] text-white border-[#2D312D]',
      warn: 'bg-[#FEF5E7] text-[#7A4409] border-[#F0D3A8]',
      error: 'bg-[#FEF3F2] text-[#912018] border-[#F6C8C4]',
    }[type] || 'bg-[#161816] text-white border-[#2D312D]';

    const dot = {
      success: 'bg-emerald-400',
      warn: 'bg-amber-500',
      error: 'bg-red-500',
    }[type] || 'bg-emerald-400';

    el.className = `toast-item pointer-events-auto flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg border shadow-lg text-[13px] font-medium ${styles}`;
    el.innerHTML = `<span class="w-1.5 h-1.5 rounded-full ${dot} shrink-0"></span><span>${message}</span>`;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(6px)';
      el.style.transition = 'all 180ms ease';
      setTimeout(() => el.remove(), 200);
    }, 2800);
  }

  // Shared Navigation Sidebar HTML Renderer (for Dashboard, Products, Edit Product)
  function renderSidebar(activeKey) {
    const activeShopId = localStorage.getItem('mretail_shop') || 'shop-1';
    const shop = SHOPS.find(s => s.id === activeShopId) || SHOPS[0];

    const navGroups = [
      {
        title: null,
        items: [
          {
            key: 'dashboard',
            label: 'Overview',
            href: 'index.html',
            icon: `<path d="M3 9.5L12 3l9 6.5V20a1 1 0 0 1-1 1h-5.5v-6.5h-5V21H4a1 1 0 0 1-1-1V9.5z"/>`,
          },
          {
            key: 'pos',
            label: 'Sales POS',
            href: 'pos.html',
            badge: 'F2',
            highlight: true,
            icon: `<path d="M4 6h16M4 10h16M6 14h4m-4 4h6m6-4v6m-3-3h6"/><rect x="3" y="4" width="18" height="16" rx="2"/>`,
          },
        ],
      },
      {
        title: 'Sales & Billing',
        items: [
          {
            key: 'sales',
            label: 'Sale Invoices',
            href: 'pos.html',
            icon: `<path d="M7 3h10a2 2 0 0 1 2 2v16l-3-2-2 2-2-2-2 2-2-2-3 2V5a2 2 0 0 1 2-2z"/><path d="M9 8h6M9 12h6M9 16h3"/>`,
          },
          {
            key: 'receipts',
            label: 'Receipts & Credit Notes',
            href: 'index.html#recent-docs',
            icon: `<path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>`,
          },
          {
            key: 'customers',
            label: 'Customers & Dues',
            href: 'index.html#receivables',
            icon: `<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>`,
          },
        ],
      },
      {
        title: 'Inventory & Purchases',
        items: [
          {
            key: 'products',
            label: 'Products & Lots',
            href: 'products.html',
            icon: `<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5M12 22V12"/>`,
          },
          {
            key: 'product-edit',
            label: 'Product Editor',
            href: 'product-edit.html?id=p-1',
            icon: `<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>`,
          },
          {
            key: 'purchases',
            label: 'Purchase Bills',
            href: 'index.html#recent-docs',
            icon: `<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18M16 10a4 4 0 0 1-8 0"/>`,
          },
          {
            key: 'suppliers',
            label: 'Suppliers & Payables',
            href: 'index.html#recent-docs',
            icon: `<path d="M3 21h18M5 21V7l8-4v18M19 21V11l-6-4"/>`,
          },
        ],
      },
      {
        title: 'Shop Setup',
        items: [
          {
            key: 'settings',
            label: 'Company & Units',
            href: 'product-edit.html?id=p-1#units-section',
            icon: `<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/>`,
          },
        ],
      },
    ];

    const groupsHtml = navGroups.map(group => {
      const heading = group.title
        ? `<div class="px-2.5 pt-4 pb-1.5 text-[11px] font-medium uppercase tracking-[0.06em] text-[#848882]">${group.title}</div>`
        : '';
      const links = group.items.map(item => {
        const isActive = item.key === activeKey;
        const baseCls = isActive
          ? 'bg-white text-[#161816] font-medium shadow-[0_1px_2px_rgba(22,24,22,0.06)] border border-[#E5E4DE]'
          : 'text-[#4E524E] hover:text-[#161816] hover:bg-[#E8E7E1]/70 border border-transparent';

        const iconColor = isActive ? 'text-[#0F4C3A]' : 'text-[#777B76]';
        const badge = item.badge
          ? `<span class="ml-auto text-[10px] font-mono-code px-1.5 py-0.5 rounded bg-[#E6E5DF] text-[#555954]">${item.badge}</span>`
          : '';

        return `
          <a href="${item.href}" class="flex items-center gap-2.5 px-2.5 py-[7px] rounded-md text-[13px] transition-colors ${baseCls}">
            <svg class="w-4 h-4 shrink-0 ${iconColor}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${item.icon}</svg>
            <span class="truncate">${item.label}</span>
            ${badge}
          </a>
        `;
      }).join('');
      return `${heading}<div class="space-y-0.5">${links}</div>`;
    }).join('');

    return `
      <aside class="w-[244px] shrink-0 bg-[#F1F1EC] border-r border-[#E4E3DD] flex flex-col h-screen sticky top-0 select-none">
        <!-- Brand + Shop Switcher -->
        <div class="p-3 border-b border-[#E4E3DD]">
          <div class="flex items-center justify-between px-1.5 mb-2.5">
            <div class="flex items-center gap-2">
              <div class="w-6 h-6 rounded-md bg-[#0F4C3A] text-white flex items-center justify-center font-semibold text-[12px] tracking-tight">m</div>
              <span class="font-semibold text-[14px] tracking-[-0.02em] text-[#161816]">mretail</span>
              <span class="text-[10px] font-mono-code text-[#7A7E78] bg-[#E6E5DF] px-1.5 py-0.5 rounded">FY ${shop.fy}</span>
            </div>
            <button onclick="MRetail.openCommandPalette()" title="Quick jump (Ctrl+K)" class="text-[11px] font-mono-code text-[#6E726D] hover:text-[#161816] px-1.5 py-0.5 rounded border border-[#DCDCD5] bg-white/80 hover:bg-white transition-colors">⌘K</button>
          </div>
          <div class="relative">
            <select id="shop-switcher-select" onchange="MRetail.switchShop(this.value)"
              class="w-full appearance-none bg-white border border-[#DCDCD5] hover:border-[#C4C3BA] rounded-md pl-2.5 pr-7 py-1.5 text-[12.5px] font-medium text-[#161816] focus:outline-none focus:border-[#0F4C3A] cursor-pointer transition-colors">
              ${SHOPS.map(s => `<option value="${s.id}" ${s.id === shop.id ? 'selected' : ''}>${s.shortName}</option>`).join('')}
            </select>
            <svg class="w-3.5 h-3.5 text-[#777B76] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 9 6 6 6-6"/></svg>
          </div>
          <div class="mt-1.5 px-1 flex items-center justify-between text-[11px] text-[#6B6F6A]">
            <span class="font-mono-code tracking-tight">${shop.gstin}</span>
            <span>${shop.stateName} (${shop.stateCode})</span>
          </div>
        </div>

        <!-- Nav Links -->
        <nav class="flex-1 overflow-y-auto px-2.5 py-3">
          ${groupsHtml}
        </nav>

        <!-- Preview Navigation Strip + User -->
        <div class="p-3 border-t border-[#E4E3DD] space-y-2.5">
          <div class="px-2 py-1.5 rounded-md bg-[#E8E7E1]/70 border border-[#DFDED7]">
            <div class="text-[10px] font-medium uppercase tracking-[0.06em] text-[#757973] mb-1">UI Preview Screens</div>
            <div class="grid grid-cols-2 gap-1 text-[11px]">
              <a href="index.html" class="px-1.5 py-0.5 rounded ${activeKey === 'dashboard' ? 'bg-white text-[#0F4C3A] font-medium' : 'text-[#525651] hover:text-[#161816]'}">1. Dashboard</a>
              <a href="products.html" class="px-1.5 py-0.5 rounded ${activeKey === 'products' ? 'bg-white text-[#0F4C3A] font-medium' : 'text-[#525651] hover:text-[#161816]'}">2. List Table</a>
              <a href="product-edit.html?id=p-1" class="px-1.5 py-0.5 rounded ${activeKey === 'product-edit' ? 'bg-white text-[#0F4C3A] font-medium' : 'text-[#525651] hover:text-[#161816]'}">3. Edit Page</a>
              <a href="pos.html" class="px-1.5 py-0.5 rounded ${activeKey === 'pos' ? 'bg-white text-[#0F4C3A] font-medium' : 'text-[#525651] hover:text-[#161816]'}">4. Sales POS</a>
            </div>
          </div>
          <div class="flex items-center gap-2.5 px-1">
            <div class="w-7 h-7 rounded-full bg-[#1F2421] text-white text-[11px] font-medium flex items-center justify-center shrink-0">GD</div>
            <div class="min-w-0 flex-1">
              <div class="text-[12.5px] font-medium text-[#161816] truncate">Gaurav Deshpande</div>
              <div class="text-[11px] text-[#757973] truncate">Owner · MCS Auth</div>
            </div>
          </div>
        </div>
      </aside>
    `;
  }

  function switchShop(shopId) {
    localStorage.setItem('mretail_shop', shopId);
    const shop = SHOPS.find(s => s.id === shopId) || SHOPS[0];
    showToast(`Switched shop to ${shop.legalName} (${shop.gstin})`);
    setTimeout(() => window.location.reload(), 350);
  }

  function getActiveShop() {
    const id = localStorage.getItem('mretail_shop') || 'shop-1';
    return SHOPS.find(s => s.id === id) || SHOPS[0];
  }

  // Command Palette (Ctrl+K / Cmd+K) for smooth pro navigation
  function mountCommandPalette() {
    if (document.getElementById('cmd-palette')) return;
    const modal = document.createElement('div');
    modal.id = 'cmd-palette';
    modal.className = 'modal-backdrop fixed inset-0 z-50 bg-[#161816]/30 flex items-start justify-center pt-[14vh] px-4';
    modal.innerHTML = `
      <div class="modal-card w-full max-w-lg bg-white rounded-xl border border-[#DCDCD5] shadow-2xl overflow-hidden">
        <div class="flex items-center gap-2.5 px-4 py-3 border-b border-[#EAE9E3]">
          <svg class="w-4 h-4 text-[#7A7E78]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
          <input id="cmd-input" type="text" placeholder="Jump to page, product, or action..." class="w-full text-[13.5px] text-[#161816] placeholder-[#8E928C] focus:outline-none" autocomplete="off" />
          <kbd class="text-[11px] font-mono-code text-[#828681] bg-[#F3F3EE] px-1.5 py-0.5 rounded border border-[#E5E4DE]">ESC</kbd>
        </div>
        <div id="cmd-results" class="max-h-72 overflow-y-auto p-1.5 space-y-0.5 text-[13px]"></div>
      </div>
    `;
    modal.addEventListener('click', e => {
      if (e.target === modal) closeCommandPalette();
    });
    document.body.appendChild(modal);

    const input = modal.querySelector('#cmd-input');
    input.addEventListener('input', () => renderCmdResults(input.value));
    input.addEventListener('keydown', e => {
      if (e.key === 'Escape') closeCommandPalette();
    });

    document.addEventListener('keydown', e => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openCommandPalette();
      } else if (e.key === 'Escape' && modal.classList.contains('open')) {
        closeCommandPalette();
      }
    });
  }

  function renderCmdResults(query = '') {
    const q = query.trim().toLowerCase();
    const pages = [
      { title: 'Overview Dashboard', sub: 'Today sales, receivables, GST position', href: 'index.html', tag: 'Page' },
      { title: 'Sales POS & Billing', sub: 'Retail counter & wholesale GST invoicing', href: 'pos.html', tag: 'POS' },
      { title: 'Products & Stock Lots', sub: 'Searchable table, filters, pagination & lot drawer', href: 'products.html', tag: 'List' },
      { title: 'Edit Product — Amul Pure Ghee 1L Tin', sub: 'Batch & expiry tracked · Used on documents', href: 'product-edit.html?id=p-1', tag: 'Edit' },
      { title: 'Create New Product', sub: 'Add physical goods or service with HSN/SAC', href: 'product-edit.html?mode=new', tag: 'Action' },
    ];
    const prodHits = PRODUCTS.slice(0, 8).map(p => ({
      title: p.name,
      sub: `${p.sku} · HSN ${p.hsn} · GST ${p.gstPercent}%`,
      href: `product-edit.html?id=${p.id}`,
      tag: p.type === 'service' ? 'Service' : 'Product',
    }));

    const all = [...pages, ...prodHits].filter(item =>
      !q || item.title.toLowerCase().includes(q) || item.sub.toLowerCase().includes(q)
    );

    const box = document.getElementById('cmd-results');
    if (!box) return;
    if (!all.length) {
      box.innerHTML = `<div class="px-3 py-6 text-center text-[#828681] text-[12.5px]">No matches for "${query}"</div>`;
      return;
    }
    box.innerHTML = all.slice(0, 8).map(item => `
      <a href="${item.href}" class="flex items-center justify-between px-3 py-2 rounded-lg hover:bg-[#F4F4EF] transition-colors">
        <div class="min-w-0">
          <div class="font-medium text-[#161816] truncate">${item.title}</div>
          <div class="text-[11.5px] text-[#757973] truncate">${item.sub}</div>
        </div>
        <span class="ml-3 shrink-0 text-[10.5px] font-mono-code px-1.5 py-0.5 rounded bg-[#EFEFE9] text-[#575B56]">${item.tag}</span>
      </a>
    `).join('');
  }

  function openCommandPalette() {
    mountCommandPalette();
    const modal = document.getElementById('cmd-palette');
    modal.classList.add('open');
    renderCmdResults('');
    setTimeout(() => document.getElementById('cmd-input')?.focus(), 40);
  }

  function closeCommandPalette() {
    document.getElementById('cmd-palette')?.classList.remove('open');
  }

  return {
    SHOPS,
    BASE_UNITS,
    DERIVED_UNITS,
    ALL_UNITS,
    PRODUCTS,
    CUSTOMERS,
    RECENT_DOCS,
    getUnitsForBase,
    getUnitById,
    formatINR,
    formatQty,
    formatDateShort,
    isLotExpired,
    daysUntil,
    getProductOnHand,
    getProductSellableQty,
    computeLineTax,
    round2,
    showToast,
    renderSidebar,
    switchShop,
    getActiveShop,
    mountCommandPalette,
    openCommandPalette,
    closeCommandPalette,
  };
})();
