let offset = 0;
let isLoading = false;
let filters = { bgaudio: false, bgmovies: false, bgarena: false, zelka: false };
let hasMoreResults = true;

function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

async function loadTorrents(reset = false) {
    const q = document.getElementById('search-bar').value.trim();
    const resultsContainer = document.getElementById('results-container');
    
    if (!q && !filters.bgaudio && !filters.bgmovies && !filters.bgarena && !filters.zelka) {
        if (reset) {
             resultsContainer.innerHTML = '<div class="empty-state">Обелете банана, като напишете име или изберете филтър...</div>';
             offset = 0;
        }
        return;
    }

    if (isLoading) return;
    
    if (reset) { 
        offset = 0; 
        hasMoreResults = true;
        resultsContainer.innerHTML = ''; 
    }

    if (!hasMoreResults && !reset) return;
    if (offset > 50000) return;

    isLoading = true;
    const loadingEl = document.getElementById('loading');
    if (loadingEl) loadingEl.style.display = 'block';

    const params = new URLSearchParams({
        q: q,
        bg_audio: filters.bgaudio,
        bg_movies: filters.bgmovies,
        bg_arena: filters.bgarena,
        zelka: filters.zelka,
        offset: offset
    });

    try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 10000);
        
        const response = await fetch(`/api/torrents?${params.toString()}`, {
            signal: controller.signal
        });
        clearTimeout(timeoutId);

        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);

        const data = await response.json();

        if (data.length > 0) {
            data.forEach(t => {
                const safeTitle = String(t.title || '')
                    .replace(/&/g, '&amp;')
                    .replace(/</g, '&lt;')
                    .replace(/>/g, '&gt;')
                    .replace(/"/g, '&quot;')
                    .replace(/'/g, '&#x27;')
                    .replace(/\//g, '&#x2F;');
                
                const safeCategory = String(t.category || '')
                    .replace(/&/g, '&amp;')
                    .replace(/</g, '&lt;')
                    .replace(/>/g, '&gt;');
                
                const safeDescription = t.description ? 
                    String(t.description)
                        .replace(/&/g, '&amp;')
                        .replace(/</g, '&lt;')
                        .replace(/>/g, '&gt;') : '';

                let cardClass = 'torrent-card';
                let buttonClass = 'magnet-btn';
                let iconImg = '';
                
                if (t.source === 'arenabg') {
                    cardClass = 'torrent-card arena-card';
                    buttonClass = 'magnet-btn arena-btn';
                    iconImg = '<img src="/static/arenabg.png" class="bg-icon" loading="lazy">';
                } else if (t.source === 'zelka') {
                    cardClass = 'torrent-card zelka-card';
                    buttonClass = 'magnet-btn zelka-btn';
                    iconImg = '<img src="/static/zelka.png" class="bg-icon" loading="lazy">';
                } else if (t.is_bgaudio) {
                    iconImg = '<img src="/static/bgaudio.png" class="bg-icon" loading="lazy">';
                }

                const descriptionHtml = safeDescription ? `<div class="torrent-desc">${safeDescription}</div>` : '';

                const hasValidHash = t.link && 
                    t.link.includes('magnet:') && 
                    t.link.match(/xt=urn:btih:[a-fA-F0-9]{40}/) !== null;

                const buttonHtml = hasValidHash 
                    ? `<a href="${t.link}" class="${buttonClass}"><img src="/static/bananadance.gif" class="bg-icon" loading="lazy">Банан</a>`
                    : `<span class="${buttonClass}" style="opacity:0.4;cursor:default;">Загубен</span>`;
	
                const cardHTML = `
    <div class="${cardClass}">
        <div class="torrent-info">
            <div class="torrent-title">
                ${iconImg}
                <span class="title-text">${safeTitle}</span>
            </div>
            ${descriptionHtml}
            <div class="torrent-meta">
                <span class="meta-tag">${safeCategory}</span>
                <span class="meta-tag size-tag">${t.size || 'N/A'}</span>
                <span class="meta-tag">ID: ${t.external_id}</span>
            </div>
        </div>
        <div class="torrent-actions">
            ${buttonHtml}
        </div>
    </div>`;
                
                resultsContainer.insertAdjacentHTML('beforeend', cardHTML);
            });
            
            offset += data.length;
            if (data.length < 20) hasMoreResults = false;
            
        } else {
            hasMoreResults = false;
            if (reset) {
                resultsContainer.innerHTML = '<div class="empty-state">Нищо не бе намерено под кората...</div>';
            }
        }
    } catch (err) {
        console.error("Грешка:", err);
        if (reset) {
            resultsContainer.innerHTML = '<div class="empty-state">Грешка при търсенето. Опитайте отново.</div>';
        }
    } finally {
        isLoading = false;
        if (loadingEl) loadingEl.style.display = 'none';
    }
}

const debouncedSearch = debounce(() => loadTorrents(true), 500);

function triggerSearch() {
    debouncedSearch();
}

function toggleFilter(type) {
    filters[type] = !filters[type];
    document.getElementById(`btn-${type}`).classList.toggle('active');
    loadTorrents(true);
}

let ticking = false;
function requestTick() {
    if (!ticking) {
        requestAnimationFrame(updateScrollPosition);
        ticking = true;
    }
}

function updateScrollPosition() {
    if (hasMoreResults && (window.innerHeight + window.scrollY) >= document.body.offsetHeight - 1000) {
        loadTorrents();
    }
    ticking = false;
}

window.addEventListener('scroll', requestTick, { passive: true });

function openDonationModal() {
    document.getElementById('donation-modal').style.display = 'block';
    setupCryptoAddresses();
}

function closeDonationModal() {
    document.getElementById('donation-modal').style.display = 'none';
    hideQRTooltip();
}

function showQRTooltip(address, event) {
    const tooltip = document.getElementById('qr-tooltip');
    const qrImg = document.getElementById('qr-image');
    
    const qrFiles = {
        'bc1qr69p0r0cejap5d797nv48lpg9yv3gdphnh6mjn': '/static/qr-btc.png',
        '0x71A035f5203DEEAc59aE2369c8B6D2C2Ce9F4E09': '/static/qr-eth.png',
        '43gbUHMGovDYGAiybkd4JxVKr8yaVe8oQUjf9A419w4Feb9TQZAPdhj16b7Jto5jeo2qF18sxQcF9CMdy97WyyGzFUcyVUb': '/static/qr-xmr.png',
        'LP9poUMfmmVyyDLkeN48FQ4v6Jrf3DwzN9': '/static/qr-ltc.png'
    };
    
    qrImg.src = qrFiles[address] || '/static/qr-default.png';
    
    let left = event.pageX + 10;
    let top = event.pageY + 10;
    if (left + 220 > window.innerWidth) left = event.pageX - 230;
    if (top + 220 > window.innerHeight) top = event.pageY - 230;
    if (left < 0) left = 10;
    if (top < 0) top = 10;
    
    tooltip.style.left = left + 'px';
    tooltip.style.top = top + 'px';
    tooltip.style.display = 'block';
}

function hideQRTooltip() {
    document.getElementById('qr-tooltip').style.display = 'none';
}

function setupCryptoAddresses() {
    const addresses = document.querySelectorAll('.crypto-address');
    addresses.forEach(addr => {
        addr.addEventListener('click', function() {
            navigator.clipboard.writeText(this.textContent).then(() => {
                const originalText = this.textContent;
                this.textContent = 'Копирано!';
                setTimeout(() => { this.textContent = originalText; }, 1000);
            });
        });
        
        if (!('ontouchstart' in window)) {
            addr.addEventListener('mouseenter', function(e) { showQRTooltip(this.textContent, e); });
            addr.addEventListener('mouseleave', hideQRTooltip);
            addr.addEventListener('mousemove', function(e) {
                const tooltip = document.getElementById('qr-tooltip');
                if (tooltip.style.display === 'block') {
                    tooltip.style.left = e.pageX + 10 + 'px';
                    tooltip.style.top = e.pageY + 10 + 'px';
                }
            });
        }
    });
}

window.addEventListener('click', function(event) {
    if (event.target === document.getElementById('donation-modal')) closeDonationModal();
});

let statsCache = null;
let statsCacheTime = 0;

async function loadStats() {
    const now = Date.now();
    if (statsCache && (now - statsCacheTime) < 300000) {
        updateStatsDisplay(statsCache);
        return;
    }
    try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 5000);
        const res = await fetch('/api/stats', { signal: controller.signal });
        clearTimeout(timeoutId);
        const data = await res.json();
        statsCache = data;
        statsCacheTime = now;
        updateStatsDisplay(data);
    } catch (e) {
        console.error("Stats fail:", e);
    }
}

function updateStatsDisplay(data) {
    const fmt = (num) => new Intl.NumberFormat('bg-BG').format(num);
    document.getElementById('stat-total').textContent = fmt(data.total);
    document.getElementById('stat-zamunda').textContent = fmt(data.zamunda);
    document.getElementById('stat-arena').textContent = fmt(data.arena);
    if (document.getElementById('stat-zelka')) {
        document.getElementById('stat-zelka').textContent = fmt(data.zelka);
    }
    document.getElementById('stats-bar').style.display = 'flex';
}

document.addEventListener('DOMContentLoaded', () => {
    loadStats();
    
    const statItems = document.querySelectorAll('.stat-item');
    statItems.forEach(item => {
        item.addEventListener('touchstart', function() {
            statItems.forEach(other => other.classList.remove('show-tooltip'));
            this.classList.add('show-tooltip');
        }, { passive: true });
    });
    
    document.addEventListener('touchstart', function(e) {
        if (!e.target.closest('.stat-item')) {
            statItems.forEach(item => item.classList.remove('show-tooltip'));
        }
    }, { passive: true });
});