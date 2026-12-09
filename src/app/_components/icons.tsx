// Kleine Linien-Icons, inline, damit keine Icon-Bibliothek nötig ist.
const base = { width: 22, height: 22, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };

export const ClockIcon = () => (<svg {...base}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>);
export const PlusIcon = () => (<svg {...base}><path d="M12 5v14M5 12h14" /></svg>);
export const BoxIcon = () => (<svg {...base}><path d="M21 8 12 3 3 8v8l9 5 9-5z" /><path d="m3 8 9 5 9-5M12 13v8" /></svg>);
export const MailIcon = () => (<svg {...base}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></svg>);
export const UserPlusIcon = () => (<svg {...base}><circle cx="9" cy="8" r="4" /><path d="M2 21a7 7 0 0 1 14 0M19 8v6M16 11h6" /></svg>);
export const ListIcon = () => (<svg {...base}><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" /></svg>);
export const DownloadIcon = () => (<svg {...base}><path d="M12 4v12m0 0-5-5m5 5 5-5M4 20h16" /></svg>);
export const ChevronIcon = () => (<svg {...base} width={18} height={18}><path d="m9 6 6 6-6 6" /></svg>);
