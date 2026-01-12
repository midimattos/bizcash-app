let logs = JSON.parse(localStorage.getItem('bizcash_data_v1')) || [];
const MEI_LIMIT = 81000;

function updateUI() {
    const now = dayjs();
    // Dashboard Geral sempre baseado no mês atual para clareza financeira
    const currentMonthLogs = logs.filter(l => dayjs(l.date).isSame(now, 'month'));
    const currentYearLogs = logs.filter(l => dayjs(l.date).isSame(now, 'year'));

    const revenue = currentMonthLogs.filter(l => l.type === 'income').reduce((a, b) => a + b.amount, 0);
    const expenses = currentMonthLogs.filter(l => l.type === 'expense').reduce((a, b) => a + b.amount, 0);
    const profit = revenue - expenses;

    const annualRevenue = currentYearLogs.filter(l => l.type === 'income').reduce((a, b) => a + b.amount, 0);
    const meiPercent = Math.min((annualRevenue / MEI_LIMIT) * 100, 100);

    // Dashboard
    document.getElementById('monthly-profit').innerText = profit.toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'});
    document.getElementById('total-revenue').innerText = revenue.toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'});
    document.getElementById('total-expenses').innerText = expenses.toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'});
    
    // MEI
    document.getElementById('mei-value').innerText = `${annualRevenue.toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'})} / 81k`;
    document.getElementById('mei-bar').style.width = `${meiPercent}%`;
    document.getElementById('mei-limit-percent').innerText = `${meiPercent.toFixed(1)}%`;
    document.getElementById('mei-bar').className = meiPercent > 85 ? 'bg-red-500 h-full rounded-full' : 'bg-amber-500 h-full rounded-full';

    // Aplica o filtro de extrato na lista
    applyFilter();
    localStorage.setItem('bizcash_data_v1', JSON.stringify(logs));
}

function applyFilter() {
    const startVal = document.getElementById('filter-start').value;
    const endVal = document.getElementById('filter-end').value;

    let filteredLogs = [...logs];

    if (startVal && endVal) {
        // Filtra registros entre as datas selecionadas (inclusive)
        filteredLogs = logs.filter(l => {
            const dateStr = dayjs(l.date).format('YYYY-MM-DD');
            return dateStr >= startVal && dateStr <= endVal;
        });
    } else {
        // Comportamento padrão: Mostrar apenas o dia de hoje se não houver filtro
        const today = dayjs().format('YYYY-MM-DD');
        filteredLogs = logs.filter(l => dayjs(l.date).format('YYYY-MM-DD') === today);
    }

    renderDaily(filteredLogs);
}

function renderDaily(displayLogs) {
    const container = document.getElementById('daily-flow');
    container.innerHTML = displayLogs.length ? '' : '<div class="text-center py-10 opacity-30 font-black text-[9px] uppercase tracking-widest">Nenhum registro neste período</div>';

    // Ordenar do mais novo para o mais antigo
    displayLogs.sort((a, b) => new Date(b.date) - new Date(a.date)).forEach(l => {
        const div = document.createElement('div');
        div.className = "bg-white p-4 rounded-2xl flex justify-between items-center border border-slate-100 shadow-sm animate-slide";
        div.innerHTML = `
            <div class="flex items-center gap-3">
                <div class="w-10 h-10 rounded-xl flex items-center justify-center ${l.type === 'income' ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-50 text-slate-500'}">
                    <i data-lucide="${l.type === 'income' ? 'shopping-cart' : 'receipt'}" class="w-5 h-5"></i>
                </div>
                <div>
                    <p class="text-xs font-black text-slate-800 tracking-tight">${l.desc}</p>
                    <p class="text-[9px] text-slate-400 font-bold uppercase tracking-tighter">
                        ${dayjs(l.date).format('DD/MM')} • ${l.category}
                    </p>
                </div>
            </div>
            <p class="text-sm font-black ${l.type === 'income' ? 'text-emerald-600' : 'text-slate-700'}">
                ${l.type === 'income' ? '+' : '-'} R$ ${l.amount.toFixed(2)}
            </p>
        `;
        container.appendChild(div);
    });
    lucide.createIcons();
}

function openModal(type) {
    document.getElementById('entry-type').value = type;
    document.getElementById('modal-title').innerText = type === 'income' ? 'Registrar Venda' : 'Lançar Gasto';
    document.getElementById('expense-options').classList.toggle('hidden', type === 'income');
    document.getElementById('biz-modal').classList.replace('hidden', 'flex');
}

function closeModal() { document.getElementById('biz-modal').classList.replace('flex', 'hidden'); }

document.getElementById('biz-form').onsubmit = (e) => {
    e.preventDefault();
    const type = document.getElementById('entry-type').value;
    logs.push({
        id: Date.now(),
        type: type,
        desc: document.getElementById('entry-desc').value,
        amount: parseFloat(document.getElementById('entry-amount').value),
        category: type === 'expense' ? document.getElementById('expense-cat').value : 'Venda Bruta',
        date: new Date().toISOString()
    });
    closeModal();
    updateUI();
    e.target.reset();
};

async function exportMonthlyReport() {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    const now = dayjs();
    const monthLogs = logs.filter(l => dayjs(l.date).isSame(now, 'month'));
    
    doc.setFontSize(22); doc.text("BizCash - Fechamento Mensal", 14, 20);
    doc.setFontSize(10); doc.text(`Gerado em: ${now.format('DD/MM/YYYY HH:mm')}`, 14, 28);

    doc.autoTable({
        startY: 35,
        head: [['Data', 'Descrição', 'Categoria', 'Valor']],
        body: monthLogs.map(l => [dayjs(l.date).format('DD/MM/YY'), l.desc, l.category, `R$ ${l.amount.toFixed(2)}`]),
        headStyles: { fillColor: [15, 23, 42] }
    });

    doc.save(`Fechamento_BizCash_${now.format('MM_YYYY')}.pdf`);
}

// Event Listeners para os filtros de data
document.getElementById('filter-start').addEventListener('change', applyFilter);
document.getElementById('filter-end').addEventListener('change', applyFilter);

// Registro do Service Worker para modo offline
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js')
            .then(() => console.log('BizCash: PWA Ativo'))
            .catch(err => console.log('Erro SW:', err));
    });
}

// Inicializa a UI
updateUI();