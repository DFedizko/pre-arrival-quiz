const EVENT_PREFIX = "on";

const setAttribute = (element, [name, value]) => {
    if (value === false || value === undefined || value === null) return;
    if (name === "text") element.textContent = value;
    else if (name.startsWith(EVENT_PREFIX))
        element.addEventListener(name.slice(EVENT_PREFIX.length).toLowerCase(), value);
    else element.setAttribute(name, value === true ? "" : value);
};

export const el = (tag, attributes = {}, children = []) => {
    const element = document.createElement(tag);
    Object.entries(attributes).forEach((entry) => setAttribute(element, entry));
    element.append(
        ...[children].flat(Infinity).filter((child) => child !== null && child !== undefined && child !== false),
    );
    return element;
};

export const byId = (id) => document.getElementById(id);

export const show = (element, visible = true) => {
    element.hidden = !visible;
};

export const showAlert = (element, message) => {
    element.textContent = message ?? "";
    show(element, Boolean(message));
};

export const withBusy = async (button, task) => {
    button.setAttribute("aria-busy", "true");
    button.disabled = true;
    try {
        return await task();
    } finally {
        button.removeAttribute("aria-busy");
        button.disabled = false;
    }
};
