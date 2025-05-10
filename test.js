let messages = []                
let offset = 0                   
const limit = 10                
let isLoading = false            
let allMessagesLoaded = false    

const handleScroll = throttle(() => {
  const chatBox = document.getElementById("chat-box");

  if (chatBox.scrollTop === 0 && !isLoading && !allMessagesLoaded) {
    loadMoreMessages();
  }
}, 300);


async function loadMoreMessages() {
    isLoading = true;
  
    const newMessages = await fetch(`/api/messages?offset=${offset}&limit=${limit}`);
  
    if (newMessages.length < limit) {
      allMessagesLoaded = true; 
    }
  
    offset += newMessages.length;
    messages = [...newMessages, ...messages]; 
  
    isLoading = false;
}

  function throttle(fn, delay) {
    let lastCall = 0;
    return function (...args) {
      const now = new Date().getTime();
      if (now - lastCall < delay) return;
      lastCall = now;
      return fn(...args);
    };
  }
  