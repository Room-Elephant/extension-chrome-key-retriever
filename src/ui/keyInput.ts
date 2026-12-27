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
  let active = -1;

  input.addEventListener("focus", open);
  input.addEventListener("click", open);
  input.addEventListener("input", open);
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
    if (suggestions !== newSuggestions) active = -1;
    suggestions = newSuggestions;
    draw();
  }

  function open() {
    isOpen = true;
    active = -1;
    draw();
  }

  function close() {
    isOpen = false;
    draw();
  }

  function choose(suggestion: HostKey) {
    close();
    onChoose(suggestion);
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === "ArrowDown") move(1);
    else if (event.key === "ArrowUp") move(-1);
    else if (event.key === "Enter" && matches[active]) choose(matches[active]);
    else if (event.key === "Escape" && matches.length) close();
    else return;
    event.preventDefault();
  }

  function move(step: 1 | -1) {
    if (!matches.length) open();
    if (!matches.length) return;
    if (active < 0 && step < 0) active = 0; // So that going up starts at the end.
    active = (active + step + matches.length) % matches.length;
    draw();
    list.children[active].scrollIntoView({ block: "nearest" });
  }

  function draw() {
    matches = isOpen ? filterSuggestions(suggestions, input.value) : [];
    list.replaceChildren(...matches.map((suggestion, index) => newOption(suggestion, index)));
    setVisible(list, matches.length > 0);
    input.setAttribute("aria-expanded", String(matches.length > 0));
    if (matches[active]) input.setAttribute("aria-activedescendant", optionId(active));
    else input.removeAttribute("aria-activedescendant");
  }

  function newOption(suggestion: HostKey, index: number) {
    const option = document.createElement("li");
    option.id = optionId(index);
    option.role = "option";
    option.ariaSelected = String(index === active);
    option.classList.add("dropdown-item", "text-wrap", "text-break");
    option.classList.toggle("active", index === active);
    option.append(newText("", suggestion.key));
    if (suggestion.domain) option.append(" ", newText("small fw-lighter", suggestion.domain));
    option.addEventListener("click", () => choose(suggestion));
    return option;
  }

  return { input, render, close };
}

function newList() {
  const list = document.createElement("ul");
  list.id = "keySuggestions";
  list.role = "listbox";
  list.ariaLabel = "Keys on this page";
  list.classList.add("dropdown-menu");
  return list;
}

function optionId(index: number) {
  return `keySuggestion-${index}`;
}

export default newKeyInput;
