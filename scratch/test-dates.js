import { parseSmartDate, formatToPTBR } from './lib/dateUtils.js';

const testCases = [
    "08/04/2026",      // PT-BR April 8th
    "04/08/2026",      // US April 8th (Ambig, should flip if current date is April)
    "25/12/2026",      // PT-BR Dec 25th (Clear)
    "12/25/2026",      // US Dec 25th (Clear)
    "2026-04-08",      // ISO April 8th
    "08/04/2026 14:30:00", // PT-BR with time
    "4/8/2026",        // US short
    "8/4/2026"         // PT short
];

console.log("Date Logic Verification:");
console.log("Current Date (Mocking Today as April 8th): 2026-04-08");

testCases.forEach(tc => {
    const parsed = parseSmartDate(tc);
    const formatted = formatToPTBR(parsed, tc.includes(":"));
    console.log(`Input: [${tc}] -> Parsed: [${parsed ? parsed.toISOString() : 'NULL'}] -> Output: [${formatted}]`);
});
