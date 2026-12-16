const LOOP_MESSAGE = "Use array methods instead of loops.";
const COMMENT_MESSAGE = "Remove comments: names must explain the code.";
const SHEBANG = "Shebang";

const LOOP_NODE_TYPES = ["ForStatement", "ForInStatement", "ForOfStatement", "WhileStatement", "DoWhileStatement"];

const reportLoop = (context) => (node) => context.report({ node, message: LOOP_MESSAGE });

const noLoops = {
    meta: { type: "problem", docs: { description: "Disallow for, for...in, for...of, while and do...while." } },
    create: (context) => Object.fromEntries(LOOP_NODE_TYPES.map((type) => [type, reportLoop(context)])),
};

const reportComments = (context) => () =>
    context.sourceCode
        .getAllComments()
        .filter((comment) => comment.type !== SHEBANG)
        .forEach((comment) => context.report({ loc: comment.loc, message: COMMENT_MESSAGE }));

const noComments = {
    meta: { type: "suggestion", docs: { description: "Disallow comments." } },
    create: (context) => ({ Program: reportComments(context) }),
};

export default {
    meta: { name: "quiz" },
    rules: { "no-loops": noLoops, "no-comments": noComments },
};
