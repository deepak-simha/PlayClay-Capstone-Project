import { defineConfig } from "allure";

// Allure 3 report: one self-contained HTML file (awesome plugin, singleFile).
export default defineConfig({
  name: "PlayClay QA suite",
  output: "./reports/allure-report",
  plugins: {
    awesome: {
      options: {
        singleFile: true,
        reportLanguage: "en",
        reportName: "PlayClay Lead screens - QA",
        groupBy: ["parentSuite", "suite", "subSuite"],
      },
    },
  },
});
