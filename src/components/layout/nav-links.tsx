import { LayoutDashboard, DollarSign, Calendar, BarChart3, Shield, Trash2, Landmark, Wine } from 'lucide-react';

export const navLinks = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/costs', label: 'Tarifas', icon: DollarSign },
  { href: '/events', label: 'Eventos', icon: Calendar },
  { href: '/treasury', label: 'Tesorería', icon: Landmark },
  { href: '/analytics', label: 'Consolidación', icon: BarChart3 },
  { href: '/especialidad', label: 'Barra, PAX & Minutero', icon: Wine },
];

export const adminLinks = [
  { href: '/governance', label: 'Gobernanza', icon: Shield },
  { href: '/events/trash', label: 'Papelera', icon: Trash2 },
];
