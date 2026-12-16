const ESCAPED_TAG_OPENER = "[/";
const ESCAPED_TAG_CLOSER = "]";

const closingTagPattern = (tag: string) => new RegExp(`<\\s*/\\s*${RegExp.escape(tag)}\\s*>`, "gi");

export const wrapInTag = (tag: string, data: string) =>
    `<${tag}>\n${data.replace(closingTagPattern(tag), `${ESCAPED_TAG_OPENER}${tag}${ESCAPED_TAG_CLOSER}`)}\n</${tag}>`;
