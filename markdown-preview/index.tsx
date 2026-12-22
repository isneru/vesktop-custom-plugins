import { addMessageAccessory, removeMessageAccessory } from "@api/MessageAccessories";
import { disableStyle, enableStyle } from "@api/Styles";
import definePlugin from "@utils/types";
import { React } from "@webpack/common";
import style from "./markdown-preview.css?managed";

declare module "./marked.min.js" {
    const marked: {
        parse(src: string, options?: { gfm?: boolean; breaks?: boolean }): string;
        use(options: { renderer: Record<string, (token: any) => string> }): void;
    };
    export { marked };
}
import { marked } from "./marked.min.js";

declare module "./highlight.min.js" {
    const hljs: {
        highlight(code: string, options: { language: string }): { value: string };
        getLanguage(name: string): unknown;
    };
    export default hljs;
}
import hljs from "./highlight.min.js";

const escapeHtml = (text: string) =>
    text.replace(/&(?!(#\d{1,7}|#x[\da-f]{1,6}|\w+);)/gi, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

marked.use({
    renderer: {
        html(token: { text: string }) {
            return escapeHtml(token.text);
        },
        text(this: any, token: { text: string; tokens?: any[] }) {
            return token.tokens ? this.parser.parseInline(token.tokens) : escapeHtml(token.text);
        },
        image(token: { href: string; title: string | null; text: string }) {
            const title = token.title ? ` title="${escapeHtml(token.title)}"` : "";
            return `<img src="${escapeHtml(token.href)}" alt="${escapeHtml(token.text)}"${title}>`;
        },
        link(this: any, token: { href: string; tokens: any[] }) {
            const label = this.parser.parseInline(token.tokens);
            if (!/^(https?:|mailto:|#)/i.test(token.href)) return label;
            return `<a href="${escapeHtml(token.href)}">${label}</a>`;
        },
        code(token: { text: string; lang?: string }) {
            const language = token.lang && hljs.getLanguage(token.lang) ? token.lang : "plaintext";
            const highlighted = hljs.highlight(token.text, { language }).value;
            return `<pre><code class="hljs language-${language}">${highlighted}</code></pre>`;
        }
    }
});

const MAX_SIZE = 100 * 1024;
const MAX_HTML_SIZE = 1024 * 1024;
const MAX_HTML_HEIGHT = 480;

const isHtml = (filename: string) => /\.html?$/i.test(filename);

function HtmlFrame({ html }: { html: string }) {
    const [height, setHeight] = React.useState(MAX_HTML_HEIGHT);

    return (
        <iframe
            className="md-preview-html"
            sandbox="allow-same-origin allow-popups"
            srcDoc={html}
            style={{ height }}
            onLoad={e => {
                const doc = e.currentTarget.contentDocument;
                if (!doc) return;
                doc.querySelectorAll("a[href]").forEach(a => {
                    const href = a.getAttribute("href")!;
                    if (href.startsWith("#")) a.setAttribute("href", "about:srcdoc" + href);
                    else a.setAttribute("target", "_blank");
                });
                const root = doc.documentElement;
                root.style.scrollbarWidth = "thin";
                root.style.scrollbarColor = "rgb(128 128 128 / 60%) transparent";
                const background = [root, doc.body]
                    .map(el => getComputedStyle(el).backgroundColor)
                    .find(color => color !== "rgba(0, 0, 0, 0)");
                if (background) e.currentTarget.style.background = background;
                if (root.scrollHeight <= MAX_HTML_HEIGHT)
                    setHeight(Math.ceil(root.getBoundingClientRect().height) || MAX_HTML_HEIGHT);
            }}
        />
    );
}

function FilePreview({ url, asHtml }: { url: string; asHtml: boolean }) {
    const [html, setHtml] = React.useState<string | null>(null);
    const [error, setError] = React.useState(false);

    React.useEffect(() => {
        const controller = new AbortController();
        fetch(url, { signal: controller.signal })
            .then(r => { if (!r.ok) throw new Error("HTTP " + r.status); return r.text(); })
            .then(text => setHtml(asHtml ? text : marked.parse(text, { gfm: true })))
            .catch(e => {
                if ((e as Error).name !== "AbortError") setError(true);
            });
        return () => controller.abort();
    }, [url, asHtml]);

    if (error) return <div className="md-preview-error">Could not load preview.</div>;
    if (html === null) return <div className="md-preview-loading">Loading preview...</div>;
    if (asHtml) return <HtmlFrame html={html} />;
    return <div className="md-preview-container" dangerouslySetInnerHTML={{ __html: html }} />;
}

export default definePlugin({
    name: "MarkdownPreview",
    description: "Renders .md, .mdx and .html file attachments as inline previews",
    authors: [{ name: "isneru", id: 0n }],
    dependencies: ["MessageAccessoriesAPI"],

    start() {
        enableStyle(style);
        addMessageAccessory("MarkdownPreview", props => {
            const attachments = (props.message.attachments as any[]).filter(
                a => isHtml(a.filename)
                    ? a.size <= MAX_HTML_SIZE
                    : (a.filename.endsWith(".md") || a.filename.endsWith(".mdx")) && a.size <= MAX_SIZE
            );
            if (!attachments.length) return null;
            return (
                <>
                    {attachments.map(a => (
                        <FilePreview key={a.id} url={a.url} asHtml={isHtml(a.filename)} />
                    ))}
                </>
            );
        });
    },

    stop() {
        disableStyle(style);
        removeMessageAccessory("MarkdownPreview");
    },
});
