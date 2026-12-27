import { setVisible } from "./dom";
import { Popup, Row } from "../core/popup";
import { SavedKey, StorageType } from "../core/types";
import {
  newButton,
  newContainer,
  newDropdown,
  newIcon,
  newLabelWithBadge,
  newText,
  setButtonContent,
} from "./components";

const STORAGE_ICONS = {
  [StorageType.SESSION]: { classNames: "fa-sharp fa-regular fa-folder-open fa-lg me-2", color: "yellow" },
  [StorageType.LOCAL]: { classNames: "fa-solid fa-box-archive fa-lg me-2", color: "brown" },
  [StorageType.COOKIE]: { classNames: "fa-solid fa-cookie-bite fa-lg me-2", color: "yellow" },
};

const COPY = { icon: { classNames: "fa-solid fa-copy fa-lg", color: "dark-gray" }, title: "Copy value" };
const COPIED = { icon: { classNames: "fa-solid fa-check fa-lg", color: "green" }, title: "Copied" };

// `fa-fw` gives both icons the same width, so the buttons don't move.
const VIEW = { icon: { classNames: "fa-solid fa-eye fa-fw fa-lg", color: "dark-gray" }, title: "View value" };
const HIDE = { icon: { classNames: "fa-solid fa-eye-slash fa-fw fa-lg", color: "dark-gray" }, title: "Hide value" };

const ERRORS = {
  failed: "Couldn't save the value on this page.",
  "invalid-json": "This sub-key holds JSON, and this isn't valid JSON.",
  "no-subkeys": "The value of this key can't hold this sub-key.",
};

/** One key in the list. The element stays the same while the key exists, `update` shows its new state. */
function newKeyRow(id: number, popup: Popup) {
  let shown: Row | undefined;

  const copyButton = newButton({ id: `copyBtn-${id}`, classNames: "px-2", ...COPY, onClick: copyValue });
  const viewButton = newButton({
    id: `viewBtn-${id}`,
    classNames: "px-2",
    ...VIEW,
    onClick: () => popup.toggleValue(id),
  });
  const setButton = newButton({
    id: `setBtn-${id}`,
    icon: { classNames: "fa-solid fa-wand-magic-sparkles fa-lg me-2", color: "dark-gray" },
    label: "Set value",
    onClick: () => popup.editValue(id),
  });
  const editButton = newButton({
    id: `editBtn-${id}`,
    icon: { classNames: "fa-solid fa-pen fa-lg me-2", color: "dark-gray" },
    label: "Edit key",
    onClick: () => popup.openForm(id),
  });
  const deleteButton = newButton({
    id: `deleteBtn-${id}`,
    icon: { classNames: "fa-solid fa-trash-can fa-lg me-2", color: "dark-gray" },
    label: "Delete key",
    onClick: () => popup.deleteKey(id),
  });

  const textArea = document.createElement("textarea");
  textArea.id = `token-${id}`;
  textArea.className = "w-100";
  textArea.rows = 1;
  textArea.addEventListener("input", () => popup.changeDraft(id, textArea.value));

  const noValue = newText("text-secondary small", "No value to show.");
  const error = newText("text-danger small", "");
  error.role = "alert";

  const editActions = newContainer(
    "mt-1 flex flex-row justify-content-end",
    newButton({
      classNames: "me-2",
      icon: { classNames: "fa-solid fa-circle-xmark fa-lg", color: "dark-gray" },
      onClick: () => popup.cancelEdit(id),
    }),
    newButton({
      classNames: "btn-outline-success",
      icon: { classNames: "fa-solid fa-floppy-disk fa-lg me-1" },
      label: "Apply",
      onClick: () => popup.saveValue(id),
    }),
  );

  const title = newContainer("flex align-items-center");
  const keyDetails = newContainer("flex flex-row flex-wrap");

  const element = document.createElement("li");
  element.className = "list-group-item px-0";
  element.append(
    newContainer(
      "flex justify-content-between align-items-center w-100",
      title,
      newContainer("flex flex-row", copyButton, viewButton, newDropdown([setButton], [editButton, deleteButton])),
    ),
    newContainer("flex flex-col mb-2", keyDetails, textArea, noValue, error),
    editActions,
  );

  function update(row: Row) {
    const { item, value, mode, draft } = row;
    const startsEditing = mode === "editing" && shown?.mode !== "editing";
    if (item !== shown?.item) showItem(item);
    shown = row;

    setVisible(copyButton, value !== undefined);
    // While editing, hiding the value would lose what was typed.
    viewButton.disabled = mode === "editing";
    setButtonContent(viewButton, mode === "viewing" ? HIDE : VIEW);

    setVisible(keyDetails, mode !== "closed");
    setVisible(textArea, mode === "editing" || (mode === "viewing" && value !== undefined));
    setVisible(noValue, mode === "viewing" && value === undefined);
    setVisible(editActions, mode === "editing");
    error.textContent = row.error ? ERRORS[row.error] : "";

    const text = mode === "editing" ? draft : (value ?? "");
    if (textArea.value !== text) textArea.value = text; // Setting it moves the cursor, even to the same text.
    textArea.disabled = mode !== "editing";
    if (startsEditing) textArea.focus();
  }

  function showItem({ type, alias, key, subKey, domain }: SavedKey) {
    title.replaceChildren(newIcon(STORAGE_ICONS[type]), newText("", alias));
    keyDetails.replaceChildren(newLabelWithBadge("Key", key));
    if (subKey) keyDetails.append(newLabelWithBadge("Subkey", subKey));
    if (domain) keyDetails.append(newLabelWithBadge("Domain", domain));
  }

  async function copyValue() {
    if (shown?.value === undefined) return;
    try {
      await navigator.clipboard.writeText(shown.value);
      setButtonContent(copyButton, COPIED);
      setTimeout(() => setButtonContent(copyButton, COPY), 1000);
    } catch (e) {
      console.log("🐶 ~ could not copy text due to:", e);
    }
  }

  return { element, update };
}

export default newKeyRow;
export type KeyRow = ReturnType<typeof newKeyRow>;
