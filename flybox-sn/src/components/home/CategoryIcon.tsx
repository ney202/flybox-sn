import { Router, Wifi, Tv, Cpu, Package, type LucideIcon } from "lucide-react";

const MAP: [RegExp, LucideIcon][] = [
  [/rout|flybox|modem|hotspot|poche/, Router],
  [/wifi|repet|extend|ampli|reseau/, Wifi],
  [/tv|android|multimedia|telecommande/, Tv],
  [/tech|gadget|informatique|numerique/, Cpu],
];

export function iconForCategory(slug: string): LucideIcon {
  return MAP.find(([re]) => re.test(slug))?.[1] ?? Package;
}
