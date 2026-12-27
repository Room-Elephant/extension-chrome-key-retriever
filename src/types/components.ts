import { StoredItem, Type } from "../domain/types";
import { Action } from "./action";
import { Icon, Option } from "./options";

export interface NewButton extends Omit<Option, "itemId" | "separator" | "onClick"> {
  classNames?: string;
  onClick?: (button: HTMLButtonElement) => void;
}

export interface NewListItemItem {
  id: number;
  text: string;
  icon: Icon;
}

export interface NewAction {
  action: HTMLButtonElement | HTMLDivElement;
  visible?: boolean;
}

export interface Footer {
  body: HTMLTextAreaElement | HTMLDivElement;
  actions: HTMLButtonElement[];
}

export interface NewItem {
  storageType: Type;
  item: StoredItem;
  actions: Action;
}

export interface NewTextArea {
  id?: string;
  classNames?: string;
  style?: string;
  disabled?: boolean;
  text?: string;
  rows?: number;
}

export interface NewListItem {
  item: NewListItemItem;
  actions: NewAction[];
  footer?: Footer;
}
