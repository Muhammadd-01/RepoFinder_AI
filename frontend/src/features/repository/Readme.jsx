import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeSanitize from "rehype-sanitize";

/** Renders README markdown safely: raw HTML is not executed, scripts and handlers are stripped. */
export default function Readme({ markdown, fullName, branch }) {
  const base = `https://github.com/${fullName}/blob/${branch || "HEAD"}/`;
  const raw = `https://raw.githubusercontent.com/${fullName}/${branch || "HEAD"}/`;
  const resolve = (url, root) => {
    if (!url || /^(https?:|mailto:|#)/i.test(url)) return url;
    if (/^[a-z]+:/i.test(url)) return undefined; // javascript:, data: and other schemes
    return root + url.replace(/^\.?\//, "");
  };
  return (
    <div className="readme text-sm leading-relaxed">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeSanitize]}
        components={{
          a: ({ href, children }) => <a href={resolve(href, base)} target="_blank" rel="noopener noreferrer nofollow">{children}</a>,
          img: ({ src, alt }) => <img src={resolve(src, raw)} alt={alt ?? ""} loading="lazy" />,
        }}
      >
        {markdown}
      </ReactMarkdown>
    </div>
  );
}
