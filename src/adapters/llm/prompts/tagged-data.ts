const ESCAPED_TAG_OPENER = "[/";
const ESCAPED_TAG_CLOSER = "]";

export const wrapInTag = (tag: string, data: string) =>
    `<${tag}>\n${data.replaceAll(`</${tag}>`, `${ESCAPED_TAG_OPENER}${tag}${ESCAPED_TAG_CLOSER}`)}\n</${tag}>`;
