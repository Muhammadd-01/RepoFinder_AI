// The colors GitHub (linguist) uses for common languages, so a language looks
// the same here as on github.com. Unknown languages get a neutral gray.
const COLORS = {
  JavaScript: "#f1e05a", TypeScript: "#3178c6", Python: "#3572A5", Java: "#b07219",
  "C++": "#f34b7d", C: "#555555", "C#": "#178600", Go: "#00ADD8", Rust: "#dea584",
  Ruby: "#701516", PHP: "#4F5D95", Swift: "#F05138", Kotlin: "#A97BFF", Dart: "#00B4AB",
  HTML: "#e34c26", CSS: "#663399", SCSS: "#c6538c", Vue: "#41b883", Svelte: "#ff3e00",
  Shell: "#89e051", PowerShell: "#012456", Blade: "#f7523f", "Jupyter Notebook": "#DA5B0B",
  R: "#198CE7", Scala: "#c22d40", Elixir: "#6e4a7e", Haskell: "#5e5086", Lua: "#000080",
  "Objective-C": "#438eff", Perl: "#0298c3", Clojure: "#db5855", Zig: "#ec915c",
  Astro: "#ff5a03", MDX: "#fcb32c", Dockerfile: "#384d54", Makefile: "#427819",
  HCL: "#844FBA", Nix: "#7e7eff", Julia: "#a270ba", Solidity: "#AA6746", Markdown: "#083fa1",
};
export const languageColor = (name) => COLORS[name] ?? "#8b949e";
