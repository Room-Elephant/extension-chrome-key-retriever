import { getElement, setVisible } from "./dom";
import { KeyFields } from "../core/keyForm";
import { Form, Popup } from "../core/popup";
import { StorageType } from "../core/types";

const ALIAS_ERRORS = {
  missing: "Please choose an alias for your entry.",
  taken: "You already use this alias for this type of storage.",
};

/** The form to add or edit a key. */
function newFormView(popup: Popup) {
  const element = getElement<HTMLFormElement>("key-form");
  const inputs = {
    key: getElement<HTMLInputElement>("key"),
    subKey: getElement<HTMLInputElement>("subKey"),
    domain: getElement<HTMLInputElement>("domain"),
    alias: getElement<HTMLInputElement>("alias"),
  };
  const typeInputs = element.querySelectorAll<HTMLInputElement>("input[name=storage]");

  element.addEventListener("input", () => popup.changeForm(readFields()));
  getElement("saveKeyBtn").addEventListener("click", popup.saveForm);
  getElement("cancelFormBtn").addEventListener("click", popup.closeForm);

  function render(form?: Form) {
    setVisible(getElement("keyForm"), !!form);
    setVisible(getElement("keyFormFooter"), !!form);
    if (!form) return;

    const { fields, errors, saveFailed } = form;
    for (const input of typeInputs) input.checked = input.value === fields.type;
    setText(inputs.key, fields.key);
    setText(inputs.subKey, fields.subKey);
    setText(inputs.domain, fields.domain);
    setText(inputs.alias, fields.alias);

    element.classList.toggle("was-validated", !!errors);
    inputs.key.setCustomValidity(errors?.key ?? "");
    inputs.domain.setCustomValidity(errors?.domain ?? "");
    inputs.alias.setCustomValidity(errors?.alias ?? "");
    getElement("aliasFeedback").textContent = errors?.alias ? ALIAS_ERRORS[errors.alias] : "";
    getElement("saveFailed").textContent = saveFailed ? "Couldn't save your entry. Please try again." : "";
  }

  function readFields(): KeyFields {
    const type = [...typeInputs].find((input) => input.checked)?.value as StorageType;
    return {
      type,
      key: inputs.key.value,
      subKey: inputs.subKey.value,
      domain: inputs.domain.value,
      alias: inputs.alias.value,
    };
  }

  return { render };
}

function setText(input: HTMLInputElement, text: string) {
  if (input.value !== text) input.value = text; // Setting it moves the cursor, even to the same text.
}

export default newFormView;
