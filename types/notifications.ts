export interface Notification {
  id: string;
  type: string;
  title: string;
  description: string;
  link?: string;
  time: string;
  read: boolean;
}
