// 最简单的测试脚本
console.log('🚀 popup_test.js 已加载');

document.addEventListener('DOMContentLoaded', function() {
    console.log('📍 DOM 已加载');
    
    const parseBtn = document.getElementById('parseBtn');
    const statusDiv = document.getElementById('status');
    
    console.log('📍 按钮查找结果:', parseBtn);
    console.log('📍 状态区域查找结果:', statusDiv);
    
    if (parseBtn) {
        parseBtn.addEventListener('click', function() {
            console.log('📍 按钮被点击了!');
            if (statusDiv) {
                statusDiv.innerHTML = '<div>测试：按钮点击成功！</div>';
            }
        });
        console.log('📍 按钮事件监听器已添加');
    } else {
        console.error('❌ 找不到解析按钮');
    }
});