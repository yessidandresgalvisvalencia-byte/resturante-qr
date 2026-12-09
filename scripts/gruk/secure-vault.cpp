
#include <sodium.h>
#include <array>
#include <vector>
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
 std::vector<B> b;
 explicit SecureBuffer(size_t n):b(n){}
 SecureBuffer(const SecureBuffer&)=delete;
 SecureBuffer& operator=(const SecureBuffer&)=delete;
 ~SecureBuffer(){
  sodium_memzero(b.data(),b.size());
 }
};

int main(int argc,char** argv){
 try{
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
   reinterpret_cast<char*>(password.b.data()),plen
  )));

  SecureBuffer input(MAX+HEADER+T+1);

  std::cin.read(
   reinterpret_cast<char*>(input.b.data()),
   input.b.size()
  );

  size_t size=std::cin.gcount();
  require(std::cin.eof());
  require(size>0&&size<input.b.size());

  std::array<B,HEADER> header{};

  if(mode=="seal"){
   require(size<=MAX);
   std::copy(MAGIC.begin(),MAGIC.end(),header.begin());
   randombytes_buf(header.data()+MAGIC.size(),S);
   randombytes_buf(header.data()+MAGIC.size()+S,N);
  }else{
   require(size>HEADER+T);
   require(size<=MAX+HEADER+T);
   std::copy_n(input.b.data(),HEADER,header.data());
   require(sodium_memcmp(
    header.data(),MAGIC.data(),MAGIC.size()
   )==0);
  }

  const B* salt=header.data()+MAGIC.size();
  const B* nonce=salt+S;

  require(crypto_pwhash(
   key.b.data(),K,
   reinterpret_cast<const char*>(password.b.data()),
   plen,salt,
   3ULL,
   size_t(268435456),
   crypto_pwhash_ALG_ARGON2ID13
  )==0);

  SecureBuffer output(MAX+HEADER+T);
  unsigned long long length=0;

  if(mode=="seal"){
   require(crypto_aead_xchacha20poly1305_ietf_encrypt(
    output.b.data(),&length,
    input.b.data(),size,
    header.data(),HEADER,nullptr,
    nonce,key.b.data()
   )==0);

   std::cout.write(
    reinterpret_cast<const char*>(header.data()),
    HEADER
   );

  }else{
   require(crypto_aead_xchacha20poly1305_ietf_decrypt(
    output.b.data(),&length,nullptr,
    input.b.data()+HEADER,size-HEADER,
    header.data(),HEADER,
    nonce,key.b.data()
   )==0);
  }

  std::cout.write(
   reinterpret_cast<const char*>(output.b.data()),
   length
  );

  require(bool(std::cout));
  return 0;

 }catch(...){
  std::cerr<<"GRUK_VAULT_REJECTED\n";
  return 1;
 }
}
