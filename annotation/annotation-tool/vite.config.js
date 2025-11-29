import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import yaml from '@rollup/plugin-yaml'
import fs from 'fs'
import path from 'path'
import jsyaml from 'js-yaml'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    yaml(),
    {
      name: 'save-categories',
      configureServer(server) {
        server.middlewares.use('/api/save-categories', (req, res, next) => {
          if (req.method === 'POST') {
            let body = '';
            req.on('data', chunk => {
              body += chunk.toString();
            });
            req.on('end', () => {
              try {
                const data = JSON.parse(body);
                const yamlStr = jsyaml.dump(data);
                const filePath = path.resolve(__dirname, 'src/categories.yaml');
                fs.writeFileSync(filePath, yamlStr);
                res.statusCode = 200;
                res.end(JSON.stringify({ success: true }));
              } catch (err) {
                console.error('Error saving categories:', err);
                res.statusCode = 500;
                res.end(JSON.stringify({ error: 'Failed to save categories' }));
              }
            });
          } else {
            next();
          }
        });

        server.middlewares.use('/api/save-tags', (req, res, next) => {
          if (req.method === 'POST') {
            let body = '';
            req.on('data', chunk => {
              body += chunk.toString();
            });
            req.on('end', () => {
              try {
                const data = JSON.parse(body);
                const yamlStr = jsyaml.dump(data);
                const filePath = path.resolve(__dirname, 'src/tags.yaml');
                fs.writeFileSync(filePath, yamlStr);
                res.statusCode = 200;
                res.end(JSON.stringify({ success: true }));
              } catch (err) {
                console.error('Error saving tags:', err);
                res.statusCode = 500;
                res.end(JSON.stringify({ error: 'Failed to save tags' }));
              }
            });
          } else {
            next();
          }
        });

        // Middleware for staging data
        server.middlewares.use('/api/staging-data', (req, res, next) => {
          if (req.method === 'GET') {
            try {
              const filePath = path.resolve(__dirname, '../json/staging_sample.json');
              if (fs.existsSync(filePath)) {
                const content = fs.readFileSync(filePath, 'utf-8');
                res.setHeader('Content-Type', 'application/json');
                res.statusCode = 200;
                res.end(content);
              } else {
                res.statusCode = 404;
                res.end(JSON.stringify({ error: 'Staging file not found' }));
              }
            } catch (err) {
              console.error('Error reading staging data:', err);
              res.statusCode = 500;
              res.end(JSON.stringify({ error: 'Failed to read staging data' }));
            }
          } else {
            next();
          }
        });

        server.middlewares.use('/api/save-annotation', (req, res, next) => {
          if (req.method === 'POST') {
            let body = '';
            req.on('data', chunk => {
              body += chunk.toString();
            });
            req.on('end', () => {
              try {
                const updatedItem = JSON.parse(body);
                const filePath = path.resolve(__dirname, '../json/staging_sample.json');

                let currentData = [];
                if (fs.existsSync(filePath)) {
                  const content = fs.readFileSync(filePath, 'utf-8');
                  currentData = JSON.parse(content);
                }

                const index = currentData.findIndex(item => item.id === updatedItem.id);
                if (index !== -1) {
                  currentData[index] = updatedItem;
                } else {
                  // Should not happen if IDs match, but maybe append?
                  // For now, assume ID exists.
                  currentData.push(updatedItem);
                }

                fs.writeFileSync(filePath, JSON.stringify(currentData, null, 4));
                res.statusCode = 200;
                res.end(JSON.stringify({ success: true }));
              } catch (err) {
                console.error('Error saving annotation:', err);
                res.statusCode = 500;
                res.end(JSON.stringify({ error: 'Failed to save annotation' }));
              }
            });
          } else {
            next();
          }
        });
      }
    }
  ],
})
