const fs = require('fs');
const path = require('path');

const featuresDir = path.join(process.cwd(), 'src/features');
const componentsDir = path.join(process.cwd(), 'src/components');

function replaceInDir(dir) {
    if (!fs.existsSync(dir)) return;
    const files = fs.readdirSync(dir);
    for (const file of files) {
        const fullPath = path.join(dir, file);
        if (fs.statSync(fullPath).isDirectory()) {
            replaceInDir(fullPath);
        } else if (fullPath.endsWith('.jsx')) {
            let content = fs.readFileSync(fullPath, 'utf8');
            let modified = false;

            if (content.includes('morning briefing')) {
                content = content.replace(/morning briefing/g, 'briefing appropriate for the current time of day');
                modified = true;
            }
            if (content.includes('morning update')) {
                content = content.replace(/morning update/g, 'update appropriate for the current time of day');
                modified = true;
            }

            if (content.includes('const userPrompt = `') && !content.includes('Current Local Time:')) {
                content = content.replace(/const userPrompt = `([\s\S]*?)`;/g, (match, p1) => {
                    if (p1.includes('Current Local Time:')) return match;
                    return `const userPrompt = \`Current Local Time: \${new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })}\n${p1}\`;`;
                });
                modified = true;
            }

            if (modified) {
                fs.writeFileSync(fullPath, content);
                console.log('Modified: ' + fullPath);
            }
        }
    }
}

replaceInDir(featuresDir);
replaceInDir(componentsDir);
