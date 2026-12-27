function addClassesToElement(element: HTMLElement, classNames: string): void {
  element.classList.add(...classNames.split(" "));
}

function setVisible(element: HTMLElement, visible: boolean): void {
  element.classList.toggle("display-none", !visible);
}

function getElement<T extends HTMLElement = HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Element "${id}" not found`);
  return element as T;
}

function downloadFile(name: string, json: string): void {
  const link = document.createElement("a");
  link.download = name;
  link.href = `data:application/json;charset=utf-8,${encodeURIComponent(json)}`;
  link.click();
}

export { addClassesToElement, downloadFile, getElement, setVisible };
