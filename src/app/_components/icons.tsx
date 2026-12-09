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
export const HomeIcon = () => (<svg {...base}><path d="M3 11 12 4l9 7" /><path d="M5 10v10h14V10" /></svg>);
export const UsersIcon = () => (<svg {...base}><circle cx="9" cy="8" r="4" /><path d="M2 21a7 7 0 0 1 14 0" /><path d="M16 4a4 4 0 0 1 0 8M22 21a7 7 0 0 0-4-6.3" /></svg>);
export const InboxIcon = () => (<svg {...base}><path d="M3 13h5l1 3h6l1-3h5" /><path d="M5 5h14l2 8v6H3v-6z" /></svg>);
export const UserIcon = () => (<svg {...base}><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg>);
export const MoreIcon = () => (<svg {...base}><circle cx="12" cy="12" r="9.5" /><path d="M8 12h.01M12 12h.01M16 12h.01" strokeWidth={3} /></svg>);
