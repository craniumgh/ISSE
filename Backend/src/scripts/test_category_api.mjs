import http from 'http';

http.get('http://127.0.0.1:4003/api/v1/category?includeChildren=true', (res) => {
  let data = '';
  res.on('data', chunk => data += chunk);
  res.on('end', () => {
    try {
      const json = JSON.parse(data);
      console.log('Status Code:', res.statusCode);
      console.log('Total Parent Categories:', json.total);
      for (const cat of json.result) {
        console.log(`[Rank ${cat.priority}] ${cat.name} (${cat.slug}) -> Image: ${cat.image}`);
        if (cat.children && cat.children.length > 0) {
          console.log(`   Subcategories (${cat.children.length}):`, cat.children.map(c => `${c.name} [Rank ${c.priority}]`).join(', '));
        }
      }
    } catch (e) {
      console.log('Parse error:', e.message, data.slice(0, 200));
    }
  });
}).on('error', err => console.error('HTTP Error:', err.message));
