import {
  Banknote,
  Briefcase,
  Car,
  CreditCard,
  DollarSign,
  Fuel,
  Gamepad2,
  HeartPulse,
  Home,
  Landmark,
  PlusCircle,
  ShoppingCart,
  Smartphone,
  Tag,
  Utensils,
  Wallet,
  Zap,
  type LucideIcon,
} from "lucide-react";

const ICON_MAP: Record<string, LucideIcon> = {
  fuel: Fuel,
  utensils: Utensils,
  "shopping-cart": ShoppingCart,
  zap: Zap,
  car: Car,
  home: Home,
  "heart-pulse": HeartPulse,
  "gamepad-2": Gamepad2,
  tag: Tag,
  banknote: Banknote,
  briefcase: Briefcase,
  "plus-circle": PlusCircle,
  smartphone: Smartphone,
  landmark: Landmark,
  "credit-card": CreditCard,
  "dollar-sign": DollarSign,
  wallet: Wallet,
};

export function getCategoryIcon(iconName: string | null | undefined): LucideIcon {
  if (!iconName) return Tag;
  return ICON_MAP[iconName] ?? Tag;
}

export function CategoryIcon({
  name,
  className,
}: {
  name: string | null | undefined;
  className?: string;
}) {
  switch (name) {
    case "fuel":
      return <Fuel className={className} />;
    case "utensils":
      return <Utensils className={className} />;
    case "shopping-cart":
      return <ShoppingCart className={className} />;
    case "zap":
      return <Zap className={className} />;
    case "car":
      return <Car className={className} />;
    case "home":
      return <Home className={className} />;
    case "heart-pulse":
      return <HeartPulse className={className} />;
    case "gamepad-2":
      return <Gamepad2 className={className} />;
    case "banknote":
      return <Banknote className={className} />;
    case "briefcase":
      return <Briefcase className={className} />;
    case "plus-circle":
      return <PlusCircle className={className} />;
    case "smartphone":
      return <Smartphone className={className} />;
    case "landmark":
      return <Landmark className={className} />;
    case "credit-card":
      return <CreditCard className={className} />;
    case "dollar-sign":
      return <DollarSign className={className} />;
    case "wallet":
      return <Wallet className={className} />;
    default:
      return <Tag className={className} />;
  }
}

export const ACCOUNT_TYPE_LABELS: Record<string, string> = {
  cash: "Efectivo",
  debit: "Débito / Banco",
  wallet: "Billetera Virtual",
  credit_card: "Tarjeta de Crédito",
};

export const FUEL_TYPES = [
  "Nafta Súper",
  "Nafta Infinia / Premium",
  "Gasoil Común",
  "Gasoil Premium",
  "GNC",
] as const;
