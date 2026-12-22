import { addMessageAccessory, removeMessageAccessory } from "@api/MessageAccessories";
import ErrorBoundary from "@components/ErrorBoundary";
import { disableStyle, enableStyle } from "@api/Styles";
import definePlugin from "@utils/types";
import { React, Tooltip } from "@webpack/common";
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
const hasToggle = (filename: string) => /\.(md|html)$/.test(filename);
const canPreview = (filename: string, size: number) =>
    isHtml(filename) ? size <= MAX_HTML_SIZE : /\.mdx?$/.test(filename) && size <= MAX_SIZE;

const openPreviews = new Set<string>();
const listeners = new Set<() => void>();
const previewKey = (url: string) => new URL(url).pathname;

function togglePreview(key: string) {
    if (!openPreviews.delete(key)) openPreviews.add(key);
    listeners.forEach(listener => listener());
}

function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => void listeners.delete(listener);
}

const useIsOpen = (key: string) => React.useSyncExternalStore(subscribe, () => openPreviews.has(key));

const PreviewToggle = ErrorBoundary.wrap(({ url }: { url: string }) => {
    const key = previewKey(url);
    const isOpen = useIsOpen(key);
    const label = isOpen ? "Hide preview" : "Show preview";

    return (
        <Tooltip text={label}>
            {props => (
                <button
                    {...props}
                    type="button"
                    className="md-preview-toggle"
                    aria-label={label}
                    aria-pressed={isOpen}
                    onClick={() => togglePreview(key)}
                >
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" />
                        <circle cx="12" cy="12" r="3" />
                    </svg>
                </button>
            )}
        </Tooltip>
    );
}, { noop: true });

function AttachmentPreview({ url, filename }: { url: string; filename: string }) {
    const isOpen = useIsOpen(previewKey(url));
    if (!isOpen && hasToggle(filename)) return null;
    return <FilePreview url={url} asHtml={isHtml(filename)} />;
}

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
                const thumb = getComputedStyle(e.currentTarget).getPropertyValue("--scrollbar-thin-thumb");
                root.style.scrollbarColor = `${thumb} transparent`;
                const background = [root, doc.body]
                    .map(el => getComputedStyle(el).backgroundColor)
                    .find(color => color !== "rgba(0, 0, 0, 0)");
                if (background) e.currentTarget.style.backgroundColor = background;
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
    description: "Renders .md, .mdx and .html file attachments inline, from a toggle on the attachment",
    authors: [{ name: "isneru", id: 0n }],
    dependencies: ["MessageAccessoriesAPI"],

    patches: [
        {
            find: "plaintext-preview-overflow-menu",
            replacement: {
                match: /(?=\(0,\i\.jsx\)\(\i,\{language:\i,setLanguage:\i,align:"top"\}\))/,
                replace: "$self.renderToggle(arguments[0]),"
            }
        }
    ],

    renderToggle({ url, fileName, fileSize }: { url: string; fileName: string; fileSize: number }) {
        return hasToggle(fileName) && canPreview(fileName, fileSize) ? <PreviewToggle url={url} /> : null;
    },

    start() {
        enableStyle(style);
        addMessageAccessory("MarkdownPreview", props => {
            const { message } = props;
            const attachments = [message, ...(message.messageSnapshots ?? []).map(s => s.message)]
                .flatMap(m => (m.attachments ?? []) as any[])
                .filter(a => canPreview(a.filename, a.size));
            if (!attachments.length) return null;
            return (
                <>
                    {attachments.map(a => (
                        <AttachmentPreview key={a.id} url={a.url} filename={a.filename} />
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
