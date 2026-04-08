/**
 * Parse a date string intelligently, handling both PT-BR (DD/MM/YYYY) and US (MM/DD/YYYY) formats.
 * It uses heuristics to determine the most likely format when ambiguous.
 */
export function parseSmartDate(value) {
    if (!value) return null;
    const raw = String(value).trim();

    // 1. Try ISO Format (YYYY-MM-DD ...)
    const isoMatch = raw.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T\s](\d{2}):(\d{2})(?::(\d{2}))?)?/);
    if (isoMatch) {
        const [_, y, m, d, hh, mm, ss] = isoMatch;
        return new Date(Number(y), Number(m) - 1, Number(d), Number(hh || 0), Number(mm || 0), Number(ss || 0));
    }

    // 2. Try DD/MM/YYYY or MM/DD/YYYY (also supports 2-digit years)
    const slashMatch = raw.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{2,4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
    if (slashMatch) {
        const p1 = Number(slashMatch[1]);
        const p2 = Number(slashMatch[2]);
        let year = Number(slashMatch[3]);
        if (year < 100) year += 2000; // Assume 20xx for 2-digit years
        
        const hh = Number(slashMatch[4] || 0);
        const mm = Number(slashMatch[5] || 0);
        const ss = Number(slashMatch[6] || 0);

        // Case A: Part 1 is day (> 12), so it's DD/MM/YYYY
        if (p1 > 12) {
            return new Date(year, p2 - 1, p1, hh, mm, ss);
        }

        // Case B: Part 2 is day (> 12), so it's MM/DD/YYYY
        if (p2 > 12) {
            return new Date(year, p1 - 1, p2, hh, mm, ss);
        }

        // Case C: Both are <= 12 (Ambiguous)
        // Heuristic: Check which interpretation is closer to "Now" (especially helpful for daily reports)
        const datePT = new Date(year, p2 - 1, p1, hh, mm, ss);
        const dateUS = new Date(year, p1 - 1, p2, hh, mm, ss);
        const now = new Date();

        // If one is in the future and the other is in the past, pick the past one (reports are usually past/present)
        if (datePT > now && dateUS <= now) return dateUS;
        if (dateUS > now && datePT <= now) return datePT;

        // Otherwise, prioritize PT-BR (DD/MM/YYYY) as specified by user
        return datePT;
    }

    // Fallback to native Date (risky but handles other strange formats)
    const fallback = new Date(raw);
    return !isNaN(fallback.getTime()) ? fallback : null;
}

/**
 * Returns a sortable date key (YYYY-MM-DD)
 */
export function toLocalDateKey(date) {
    if (!date) return "";
    const d = date instanceof Date ? date : new Date(date);
    if (isNaN(d.getTime())) return "";
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/**
 * Format date for display in PT-BR
 */
export function formatToPTBR(date, includeTime = false) {
    if (!date) return "—";
    const d = date instanceof Date ? date : new Date(date);
    if (isNaN(d.getTime())) return "—";

    const options = {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
    };

    if (includeTime) {
        options.hour = "2-digit";
        options.minute = "2-digit";
    }

    return d.toLocaleString("pt-BR", options);
}
