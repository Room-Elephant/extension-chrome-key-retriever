export interface Icon {
  classNames: string;
  style?: string;
}

export interface Option {
  id?: string;
  itemId: number;
  icon: Icon;
  label?: string;
  disabled?: boolean;
  onClick: (itemId: number, element: HTMLButtonElement) => void;
  separator?: boolean;
}
