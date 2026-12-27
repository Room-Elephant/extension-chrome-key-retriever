import { addClassesToElement } from "./dom";

interface Icon {
  classNames: string;
  color?: string;
}

interface NewButton {
  id?: string;
  classNames?: string;
  icon: Icon;
  label?: string;
  /** Says what a button without a label does. */
  title?: string;
  onClick?: () => void;
}

function newIcon({ classNames, color }: Icon) {
  const icon = document.createElement("i");
  icon.ariaHidden = "true"; // Otherwise screen readers read its symbol instead of the title of the button.
  addClassesToElement(icon, classNames);
  if (color) icon.style.color = `var(--${color})`;
  return icon;
}

function newButton({ id, classNames, icon, label, title, onClick }: NewButton) {
  const button = document.createElement("button");
  button.type = "button";
  if (id) button.id = id;
  addClassesToElement(button, classNames ? `btn ${classNames}` : "btn");
  if (onClick) button.addEventListener("click", onClick);

  setButtonContent(button, { icon, label, title });
  return button;
}

function setButtonContent(
  button: HTMLButtonElement,
  { icon, label = "", title = "" }: Pick<NewButton, "icon" | "label" | "title">,
) {
  button.title = title;
  button.replaceChildren(newIcon(icon), label);
}

function newContainer(classNames: string, ...children: (Node | string)[]) {
  const container = document.createElement("div");
  addClassesToElement(container, classNames);
  container.append(...children);
  return container;
}

// Opens over the rest of the popup, like the button below the list, instead of making the list taller.
const MENU_POSITION = {
  strategy: "fixed",
  modifiers: [
    { name: "preventOverflow", options: { padding: 6 } },
    { name: "offset", options: { offset: [0, 2] } },
  ],
};

/** A menu behind a "more" button. Each group of options is separated by a line. */
function newDropdown(...groups: HTMLButtonElement[][]) {
  const toggle = newButton({
    classNames: "px-2",
    icon: { classNames: "fa-solid fa-ellipsis-vertical fa-width-auto", color: "dark-gray" },
  });
  toggle.dataset.bsToggle = "dropdown";
  toggle.dataset.bsPopperConfig = JSON.stringify(MENU_POSITION);
  toggle.setAttribute("aria-expanded", "false");

  const menu = document.createElement("ul");
  menu.classList.add("dropdown-menu");
  groups.forEach((options, index) => {
    if (index > 0) menu.append(newSeparator());
    for (const option of options) {
      option.classList.add("dropdown-item");
      menu.append(newMenuEntry(option));
    }
  });

  return newContainer("dropdown dropstart", toggle, menu);
}

function newSeparator() {
  const line = document.createElement("hr");
  line.classList.add("dropdown-divider");
  return newMenuEntry(line);
}

function newMenuEntry(content: HTMLElement) {
  const entry = document.createElement("li");
  entry.append(content);
  return entry;
}

function newLabelWithBadge(label: string, value: string) {
  // Long values continue on the next line, because the end can be what tells them apart.
  const badge = newText("badge text-bg-secondary text-wrap text-break text-start lh-sm me-3", value);
  return newContainer("mb-2", newText("me-2 fw-lighter", label), badge);
}

function newText(classNames: string, text: string) {
  const element = document.createElement("span");
  if (classNames) addClassesToElement(element, classNames);
  element.textContent = text;
  return element;
}

export { newButton, newContainer, newDropdown, newIcon, newLabelWithBadge, newText, setButtonContent };
