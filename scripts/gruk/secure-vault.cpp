
#include <sodium.h>
#include <array>
#include <sys/resource.h>
#include <iostream>
#include <stdexcept>
#include <string>
#include <algorithm>

using B=unsigned char;

constexpr size_t S=crypto_pwhash_SALTBYTES;
constexpr size_t N=
 crypto_aead_xchacha20poly1305_ietf_NPUBBYTES;
constexpr size_t K=
 crypto_aead_xchacha20poly1305_ietf_KEYBYTES;
constexpr size_t T=
 crypto_aead_xchacha20poly1305_ietf_ABYTES;

constexpr std::array<B,8> MAGIC={
 'G','R','U','K','S','V',1,0
};

constexpr size_t HEADER=MAGIC.size()+S+N;
constexpr size_t MAX=16384;

void require(bool v){
 if(!v) throw std::runtime_error("REJECTED");
}

struct SecureBuffer {
 B* ptr;
 size_t count;

 explicit SecureBuffer(size_t n)
  :ptr(static_cast<B*>(sodium_malloc(n))),count(n){
  if(!ptr)throw std::runtime_error("MEMORY_UNAVAILABLE");
  if(sodium_mlock(ptr,count)!=0){
   sodium_free(ptr);
   throw std::runtime_error("MEMORY_LOCK_FAILED");
  }
  sodium_memzero(ptr,count);
 }

 SecureBuffer(const SecureBuffer&)=delete;
 SecureBuffer& operator=(const SecureBuffer&)=delete;

 B* data(){return ptr;}
 size_t size()const{return count;}

 ~SecureBuffer(){
  sodium_memzero(ptr,count);
  sodium_free(ptr);
 }
};

int main(int argc,char** argv){
 try{
  const struct rlimit coreLimit={0,0};
  require(setrlimit(RLIMIT_CORE,&coreLimit)==0);
  require(sodium_init()>=0);
  require(argc==2);

  std::string mode=argv[1];
  require(mode=="seal"||mode=="open");

  // Synthetic protocol:
  // two-byte password length, password, payload.
  int hi=std::cin.get(),lo=std::cin.get();
  require(hi>=0&&lo>=0);

  size_t plen=(size_t(hi)<<8)|size_t(lo);
  require(plen>=16&&plen<=1024);

  SecureBuffer password(plen),key(K);

  require(bool(std::cin.read(
   reinterpret_cast<char*>(password.data()),plen
  )));

  SecureBuffer input(MAX+HEADER+T+1);

  std::cin.read(
   reinterpret_cast<char*>(input.data()),
   input.size()
  );

  size_t size=std::cin.gcount();
  require(std::cin.eof());
  require(size>0&&size<input.size());

  std::array<B,HEADER> header{};

  if(mode=="seal"){
   require(size<=MAX);
   std::copy(MAGIC.begin(),MAGIC.end(),header.begin());
   randombytes_buf(header.data()+MAGIC.size(),S);
   randombytes_buf(header.data()+MAGIC.size()+S,N);
  }else{
   require(size>HEADER+T);
   require(size<=MAX+HEADER+T);
   std::copy_n(input.data(),HEADER,header.data());
   require(sodium_memcmp(
    header.data(),MAGIC.data(),MAGIC.size()
   )==0);
  }

  const B* salt=header.data()+MAGIC.size();
  const B* nonce=salt+S;

  require(crypto_pwhash(
   key.data(),K,
   reinterpret_cast<const char*>(password.data()),
   plen,salt,
   3ULL,
   size_t(268435456),
   crypto_pwhash_ALG_ARGON2ID13
  )==0);

  SecureBuffer output(MAX+HEADER+T);
  unsigned long long length=0;
  sodium_memzero(password.data(),password.size());

  if(mode=="seal"){
   require(crypto_aead_xchacha20poly1305_ietf_encrypt(
    output.data(),&length,
    input.data(),size,
    header.data(),HEADER,nullptr,
    nonce,key.data()
   )==0);

   require(length==size+T);
   std::cout.write(
    reinterpret_cast<const char*>(header.data()),
    HEADER
   );

  }else{
   require(crypto_aead_xchacha20poly1305_ietf_decrypt(
    output.data(),&length,nullptr,
    input.data()+HEADER,size-HEADER,
    header.data(),HEADER,
    nonce,key.data()
   )==0);
  }

  if(mode=="open")require(length==size-HEADER-T);
  sodium_memzero(key.data(),key.size());
  sodium_memzero(input.data(),input.size());

  std::cout.write(
   reinterpret_cast<const char*>(output.data()),
   length
  );

  std::cout.flush();
  require(bool(std::cout));
  return 0;

 }catch(...){
  std::cerr<<"GRUK_VAULT_REJECTED\n";
  return 1;
 }
}
