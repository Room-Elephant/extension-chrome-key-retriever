import { newText } from "./components";
import { getElement, setVisible } from "./dom";
import { filterSuggestions } from "../core/keySuggestions";
import { HostKey } from "../core/types";

/** A text field with a list of suggestions. Any other text can be typed too. */
function newKeyInput(onChoose: (suggestion: HostKey) => void) {
  const input = getElement<HTMLInputElement>("key");
  const list = newList();
  let suggestions: HostKey[] = [];
  let matches: HostKey[] = [];
  let isOpen = false;
  let isTyping = false;
  let active = -1;

  input.addEventListener("focus", () => {
    isTyping = false;
    open();
  });
  input.addEventListener("click", open);
  input.addEventListener("input", () => {
    isTyping = true;
    open();
  });
  input.addEventListener("blur", close);
  input.addEventListener("keydown", onKeyDown);
  // Otherwise a click takes the focus from the field, which closes the list before the click arrives.
  list.addEventListener("mousedown", (event) => event.preventDefault());

  input.role = "combobox";
  input.ariaAutoComplete = "list";
  input.setAttribute("aria-controls", list.id);
  input.after(list);
  draw();

  function render(key: string, newSuggestions: HostKey[]) {
    input.value = key;
    if (!haveSameKeys(suggestions, newSuggestions)) active = -1;
    suggestions = newSuggestions;
    draw();
  }

  function open() {
    isOpen = true;
    active = -1;
    draw();
    list.scrollTop = 0;
  }

  function close() {
    isOpen = false;
    draw();
  }

  function choose(suggestion: HostKey) {
    isTyping = false;
    close();
    onChoose(suggestion);
  }

  function onKeyDown(event: KeyboardEvent) {
    const isModified = event.shiftKey || event.ctrlKey || event.altKey || event.metaKey;
    if (event.isComposing || isModified) return;
    if (handleKey(event.key)) event.preventDefault();
  }

  /** Returns whether the key was for the list, and not for the text. */
  function handleKey(key: string): boolean {
    if (key === "ArrowDown") return move(1);
    if (key === "ArrowUp") return move(-1);
    if (key === "Enter" && matches[active]) {
      choose(matches[active]);
      return true;
    }
    if (key === "Escape" && matches.length) {
      close();
      return true;
    }
    return false;
  }

  function move(step: 1 | -1): boolean {
    if (!matches.length) open();
    if (!matches.length) return false;
    if (active < 0 && step < 0) active = 0; // So that going up starts at the end.
    active = (active + step + matches.length) % matches.length;
    draw();
    list.children[active].scrollIntoView({ block: "nearest" });
    return true;
  }

  function draw() {
    // Before the user types, the field can have the key of an entry, which would hide the others.
    const search = isTyping ? input.value : "";
    const newMatches = isOpen ? filterSuggestions(suggestions, search) : [];
    // A click is lost when its option is replaced before the mouse button is released.
    if (!haveSameKeys(matches, newMatches)) list.replaceChildren(...newMatches.map((match, i) => newOption(match, i)));
    matches = newMatches;

    [...list.children].forEach((option, index) => {
      option.classList.toggle("active", index === active);
      option.ariaSelected = String(index === active);
    });
    setVisible(list, matches.length > 0);
    input.setAttribute("aria-expanded", String(matches.length > 0));
    if (matches[active]) input.setAttribute("aria-activedescendant", optionId(active));
    else input.removeAttribute("aria-activedescendant");
  }

  function newOption(suggestion: HostKey, index: number) {
    const option = document.createElement("li");
    option.id = optionId(index);
    option.role = "option";
    option.classList.add("dropdown-item", "text-break");
    option.append(newText("", suggestion.key));
    if (suggestion.domain) option.append(" ", newText("small fw-lighter", suggestion.domain));
    option.addEventListener("click", () => choose(suggestion));
    return option;
  }

  return { input, render, close };
}

function haveSameKeys(a: HostKey[], b: HostKey[]) {
  return a.length === b.length && a.every(({ key, domain }, i) => key === b[i].key && domain === b[i].domain);
}

function newList() {
  const list = document.createElement("ul");
  list.id = "keySuggestions";
  list.role = "listbox";
  list.tabIndex = -1; // Otherwise Tab goes to the list when it can scroll.
  list.ariaLabel = "Keys on this page";
  list.classList.add("dropdown-menu");
  return list;
}

function optionId(index: number) {
  return `keySuggestion-${index}`;
}

export default newKeyInput;
