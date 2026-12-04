import { Bike, Coffee, Gamepad2, GraduationCap, MessagesSquare, Mountain, Shapes } from 'lucide-react';

export const categoryIcons = { sports: Bike, gaming: Gamepad2, social: Coffee, travel: Mountain, academics: GraduationCap, conversations: MessagesSquare, other: Shapes };
const photos = { sports: 'hoops', travel: 'hike', social: 'coffee', gaming: 'gaming', academics: 'study', conversations: 'coffee' };
export const coverFor = item => item.image || '/media/' + (photos[item.slug] || 'hero') + '.jpg';
export const fee = amount => Number(amount) ? '₱' + Number(amount).toLocaleString('en-PH', { maximumFractionDigits: 2 }) : 'Free';
export const date = value => value ? new Intl.DateTimeFormat('en-PH', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Manila'
}).format(new Date(value)) : '';
export const manilaInput = value => value ? new Date(new Date(value).getTime() + 8 * 3600000).toISOString().slice(0, 16) : '';
