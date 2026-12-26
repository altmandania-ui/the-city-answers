#!/bin/sh
# Publishes the site to GitHub Pages: builds it, then pushes the built files to the gh-pages branch.
# Run with: npm run deploy
set -e
# GitHub Pages has no server of its own: the plan and the 3D walk are asked from the one on Render
VITE_API="${VITE_API:-https://haeir-ona.onrender.com}" npm run build
cd dist
touch .nojekyll
rm -rf .git
git init -q -b gh-pages
git add -A
git -c user.name="deploy" -c user.email="deploy@users.noreply.github.com" commit -qm "Publish site"
git -c credential.helper= -c credential.helper='!gh auth git-credential' push -qf https://github.com/altmandania-ui/the-city-answers.git gh-pages
rm -rf .git
echo "Published: https://altmandania-ui.github.io/the-city-answers/ (it can take a minute to update)"
