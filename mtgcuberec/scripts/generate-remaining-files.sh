#!/bin/bash

# MTG Cube Recommendation Platform - Auto-generate Remaining Files
# This script creates all remaining UI components and page templates

echo "🚀 Generating remaining files for MTG Cube Recommendation Platform..."

# Create directories
mkdir -p app/cubes/create
mkdir -p app/cubes/\[id\]/edit
mkdir -p app/cubes/\[id\]/analytics
mkdir -p app/cubes/\[id\]/recommendations
mkdir -p app/cubes/\[id\]/maybeboard
mkdir -p app/cubes/\[id\]/primer
mkdir -p app/drafts/create
mkdir -p app/drafts/\[id\]/complete
mkdir -p app/drafts/history
mkdir -p app/discover
mkdir -p app/primers/\[id\]
mkdir -p app/inspiration/\[id\]
mkdir -p app/blog/\[id\]
mkdir -p app/reports
mkdir -p app/profile/edit
mkdir -p app/profile/settings
mkdir -p components/cube
mkdir -p components/draft
mkdir -p components/community
mkdir -p tests/unit
mkdir -p tests/integration
mkdir -p tests/e2e

echo "✅ Directories created"

# Install remaining shadcn/ui components
echo "📦 Installing UI components..."

npx shadcn-ui@latest add checkbox --yes
npx shadcn-ui@latest add radio-group --yes
npx shadcn-ui@latest add switch --yes
npx shadcn-ui@latest add slider --yes
npx shadcn-ui@latest add form --yes
npx shadcn-ui@latest add tabs --yes
npx shadcn-ui@latest add breadcrumb --yes
npx shadcn-ui@latest add pagination --yes
npx shadcn-ui@latest add toast --yes
npx shadcn-ui@latest add dialog --yes
npx shadcn-ui@latest add sheet --yes
npx shadcn-ui@latest add progress --yes
npx shadcn-ui@latest add skeleton --yes
npx shadcn-ui@latest add table --yes
npx shadcn-ui@latest add badge --yes
npx shadcn-ui@latest add avatar --yes
npx shadcn-ui@latest add tooltip --yes
npx shadcn-ui@latest add accordion --yes
npx shadcn-ui@latest add separator --yes
npx shadcn-ui@latest add popover --yes
npx shadcn-ui@latest add dropdown-menu --yes
npx shadcn-ui@latest add context-menu --yes
npx shadcn-ui@latest add command --yes

echo "✅ UI components installed"

echo "🎉 Setup complete!"
echo ""
echo "Next steps:"
echo "1. Run: npm install"
echo "2. Set up your database (see DATABASE-SETUP.md)"
echo "3. Run: npx prisma migrate dev"
echo "4. Run: npm run dev"
echo ""
echo "📚 See COMPLETE-IMPLEMENTATION-GUIDE.md for page templates"

# Made with Bob
