import { newText } from "./components";
import { getElement, setVisible } from "./dom";
import { filterSuggestions } from "../core/keySuggestions";
import { HostKey } from "../core/types";

/** A text field with a list of suggestions. Any other text can be typed too. */
function newKeyInput(onChoose: (suggestion: HostKey) => void) {
  const input = getElement<HTMLInputElement>("key");
  const list = getElement("keySuggestions");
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
    const isShown = isOpen && matches.length > 0;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (!isShown) open();
      if (!matches.length) return;
      const isDown = event.key === "ArrowDown";
      if (active < 0) active = isDown ? 0 : matches.length - 1;
      else active = (active + (isDown ? 1 : -1) + matches.length) % matches.length;
      draw();
      list.children[active].scrollIntoView({ block: "nearest" });
    } else if (event.key === "Enter" && isShown && active >= 0) {
      choose(matches[active]);
    } else if (event.key === "Escape" && isShown) {
      close();
    } else {
      return;
    }
    event.preventDefault();
  }

  function draw() {
    matches = isOpen ? filterSuggestions(suggestions, input.value) : [];
    list.replaceChildren(...matches.map(newOption));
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

function optionId(index: number) {
  return `keySuggestion-${index}`;
}

export default newKeyInput;
