export interface SenderPalette {
  avatar: string;
  name: string;
}

const PALETTES: SenderPalette[] = [
  {
    avatar:
      "bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-200",
    name: "text-indigo-600 dark:text-indigo-300",
  },
  {
    avatar:
      "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-200",
    name: "text-emerald-600 dark:text-emerald-300",
  },
  {
    avatar:
      "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200",
    name: "text-amber-700 dark:text-amber-300",
  },
  {
    avatar:
      "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-200",
    name: "text-rose-600 dark:text-rose-300",
  },
  {
    avatar:
      "bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-200",
    name: "text-sky-600 dark:text-sky-300",
  },
  {
    avatar:
      "bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-200",
    name: "text-violet-600 dark:text-violet-300",
  },
  {
    avatar:
      "bg-teal-100 text-teal-700 dark:bg-teal-950 dark:text-teal-200",
    name: "text-teal-600 dark:text-teal-300",
  },
  {
    avatar:
      "bg-fuchsia-100 text-fuchsia-700 dark:bg-fuchsia-950 dark:text-fuchsia-200",
    name: "text-fuchsia-600 dark:text-fuchsia-300",
  },
];

export function getSenderPalette(seed: string): SenderPalette {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  const index = Math.abs(hash) % PALETTES.length;
  return PALETTES[index] ?? PALETTES[0];
}
