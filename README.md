# VVS Akuten — administration

This repository contains the original Windows desktop application and a static browser-based version published with GitHub Pages.

## Using the website

The website lets you register work, search saved work by customer, and print or save an invoice as PDF. Your records are stored in the browser's local storage on the current device; they are not uploaded or synchronized. Export both CSV backup files regularly and keep them somewhere secure. Import `invoices.csv` and `estates.csv` together to restore invoice and property details.

Because GitHub Pages is public hosting, the website files are public. Do not put customer or financial information in the source files, repository, or issue tracker. Browser records are not protected by an account or password; do not use the tool on a shared device.

## Publishing

GitHub Actions deploys the contents of the repository to Pages whenever a commit is pushed to `master`. The site URL is:

https://jonnywdeveloper.github.io/PlummersCompanyAdminTool/
